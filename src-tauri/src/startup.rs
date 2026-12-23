use serde::Deserialize;
use std::time::{Duration, Instant};
#[cfg(windows)]
use std::{
    path::PathBuf,
    sync::{Arc, Mutex},
};
use tauri::{AppHandle, WebviewWindowBuilder};

pub struct StartupDelay {
    show_at: Instant,
    #[cfg(windows)]
    opened_marker: Option<OpenedMarker>,
}

#[cfg(windows)]
type OpenedMarker = Arc<Mutex<Option<PathBuf>>>;

impl StartupDelay {
    fn splash(duration: Duration) -> Self {
        Self {
            show_at: Instant::now() + duration,
            #[cfg(windows)]
            opened_marker: None,
        }
    }

    pub fn remaining(&self) -> Duration {
        self.show_at.saturating_duration_since(Instant::now())
    }

    pub fn mark_opened(&self) {
        #[cfg(windows)]
        if let Some(marker) = &self.opened_marker {
            if let Ok(guard) = marker.lock() {
                if let Some(path) = guard.as_ref() {
                    let _ = std::fs::File::create(path);
                }
            }
        }
    }
}

#[derive(Deserialize)]
struct StartupPreferences {
    settings: Option<StartupSettings>,
}

#[derive(Deserialize)]
struct StartupSettings {
    #[serde(rename = "startupStyle")]
    startup_style: Option<String>,
}

pub fn begin(app: &AppHandle) -> StartupDelay {
    let style = super::library_path(app)
        .ok()
        .and_then(|path| std::fs::read(path).ok())
        .and_then(|json| serde_json::from_slice::<StartupPreferences>(&json).ok())
        .and_then(|library| library.settings.and_then(|settings| settings.startup_style))
        .unwrap_or_else(|| "splash".to_string());

    if style == "none" {
        return StartupDelay::splash(Duration::ZERO);
    }

    #[cfg(windows)]
    if style == "terminal" {
        if let Ok(opened_marker) = terminal(app) {
            return StartupDelay {
                show_at: Instant::now() + Duration::from_secs(8),
                opened_marker: Some(opened_marker),
            };
        }
    }

    if let Some(config) = app
        .config()
        .app
        .windows
        .iter()
        .find(|win| win.label == "splash")
    {
        if let Ok(builder) = WebviewWindowBuilder::from_config(app, config) {
            if builder.build().is_ok() {
                return StartupDelay::splash(Duration::from_millis(1800));
            }
        }
    }

    StartupDelay::splash(Duration::ZERO)
}

#[cfg(windows)]
fn terminal(app: &AppHandle) -> Result<OpenedMarker, Box<dyn std::error::Error>> {
    use std::{
        fs,
        io::Write,
        os::windows::process::CommandExt,
        process::Command,
        time::{SystemTime, UNIX_EPOCH},
    };
    use tauri::Manager;

    const CREATE_NEW_CONSOLE: u32 = 0x0000_0010;
    const BATCH: &[u8] = include_bytes!("startup.bat");

    let cmd = PathBuf::from(std::env::var_os("SystemRoot").ok_or("SystemRoot unavailable")?)
        .join("System32")
        .join("cmd.exe");
    let cache_dir = app.path().app_cache_dir()?;
    fs::create_dir_all(&cache_dir)?;
    let timestamp = SystemTime::now().duration_since(UNIX_EPOCH)?.as_nanos();
    let dir = cache_dir.join(format!("startup-{}-{timestamp}", std::process::id()));
    fs::create_dir(&dir)?;
    let script = dir.join("startup.bat");
    let opened_marker = Arc::new(Mutex::new(Some(dir.join("ui-open.flag"))));
    let version = display_version()
        .map(str::to_owned)
        .unwrap_or_else(|| app.package_info().version.to_string());
    let spawn = (|| -> std::io::Result<std::process::Child> {
        {
            let mut file = fs::OpenOptions::new()
                .create_new(true)
                .write(true)
                .open(&script)?;
            file.write_all(BATCH)?;
        }
        // The script name is fixed, and the directory is passed outside the shell command.
        Command::new(cmd)
            .current_dir(&dir)
            .env("SYNC_BOOT_VERSION", version)
            .env("SYNC_BOOT_EXE", std::env::current_exe()?)
            .args(["/D", "/Q", "/C", "startup.bat"])
            .creation_flags(CREATE_NEW_CONSOLE)
            .spawn()
    })();
    match spawn {
        Ok(mut child) => {
            let cleanup_marker = Arc::clone(&opened_marker);
            std::thread::spawn(move || {
                let deadline = Instant::now() + Duration::from_secs(18);
                loop {
                    match child.try_wait() {
                        Ok(Some(_)) => break,
                        Ok(None) if Instant::now() < deadline => {
                            std::thread::sleep(Duration::from_millis(100));
                        }
                        _ => {
                            let _ = child.kill();
                            let _ = child.wait();
                            break;
                        }
                    }
                }
                if let Ok(mut guard) = cleanup_marker.lock() {
                    if let Some(path) = guard.take() {
                        let _ = fs::remove_file(path);
                    }
                }
                let _ = fs::remove_file(script);
                let _ = fs::remove_dir(dir);
            });
            Ok(opened_marker)
        }
        Err(error) => {
            let _ = fs::remove_file(script);
            let _ = fs::remove_dir(dir);
            Err(error.into())
        }
    }
}

#[cfg(windows)]
fn display_version() -> Option<&'static str> {
    include_str!("../../src/renderer/src/lib/changelog.ts")
        .lines()
        .filter_map(|line| {
            let field = line.trim_start();
            let value = field
                .strip_prefix("\"version\":")
                .or_else(|| field.strip_prefix("version:"))?;
            let version = value.trim().trim_end_matches(',').trim_matches(['\'', '"']);
            (version.starts_with("b.")
                && version
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'-')))
            .then_some(version)
        })
        .next()
}

#[cfg(windows)]
pub fn draw_console() -> Result<(), Box<dyn std::error::Error>> {
    use std::{
        os::windows::io::{FromRawHandle, OwnedHandle},
        path::Path,
    };
    use windows::core::w;
    use windows::Win32::{
        Foundation::GENERIC_WRITE,
        Storage::FileSystem::{
            CreateFileW, FILE_FLAGS_AND_ATTRIBUTES, FILE_SHARE_READ, FILE_SHARE_WRITE,
            OPEN_EXISTING,
        },
        System::{
            Console::{
                AttachConsole, SetConsoleTextAttribute, WriteConsoleW, ATTACH_PARENT_PROCESS,
                FOREGROUND_BLUE, FOREGROUND_INTENSITY, FOREGROUND_RED,
            },
            SystemInformation::GetLocalTime,
        },
    };

    // GUI builds are not automatically attached to the batch file's new console.
    // Debug builds may already be attached.
    unsafe {
        let _ = AttachConsole(ATTACH_PARENT_PROCESS);
    }
    let handle = unsafe {
        CreateFileW(
            w!("CONOUT$"),
            GENERIC_WRITE.0,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            FILE_FLAGS_AND_ATTRIBUTES(0),
            None,
        )?
    };
    let _output = unsafe { OwnedHandle::from_raw_handle(handle.0) };
    let time = unsafe { GetLocalTime() };
    let version = std::env::var("SYNC_BOOT_VERSION").unwrap_or_else(|_| "dev".into());
    let text = format!(
        "sync {}   {:02}.{:02}.{:04}\r\n时间  {:02}:{:02}:{:02}\r\n正在加载  Loading...\r\n",
        version, time.wDay, time.wMonth, time.wYear, time.wHour, time.wMinute, time.wSecond,
    );
    let text = text.encode_utf16().collect::<Vec<_>>();
    unsafe {
        SetConsoleTextAttribute(
            handle,
            FOREGROUND_RED | FOREGROUND_BLUE | FOREGROUND_INTENSITY,
        )?;
        WriteConsoleW(handle, &text, None, None)?;
    }

    let started = Instant::now();
    let mut greeted = false;
    while !Path::new("ui-open.flag").exists() && started.elapsed() < Duration::from_secs(17) {
        if !greeted && started.elapsed() >= Duration::from_secs(5) {
            let greeting = "你好，成功了！ :3\r\n".encode_utf16().collect::<Vec<_>>();
            unsafe { WriteConsoleW(handle, &greeting, None, None)? };
            greeted = true;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    Ok(())
}
