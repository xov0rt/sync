mod media;
mod presence;
mod startup;
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, fs, path::PathBuf, sync::Mutex, time::Duration};
use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};

#[derive(Serialize)]
struct TrackInfo {
    title: String,
    artist: String,
    thumb: String,
}

fn library_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("library.json"))
}

/// Liest die Bibliothek (JSON-Text). Falls noch keine existiert, werden die Dateien der
/// früheren Electron- bzw. Python-Version übernommen.
#[tauri::command]
fn load_library(app: tauri::AppHandle) -> Option<String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(p) = library_path(&app) {
        candidates.push(p);
    }
    if let Ok(roaming) = app.path().data_dir() {
        candidates.push(roaming.join("CloudPlayer").join("library.json")); // Electron
    }
    if let Ok(home) = app.path().home_dir() {
        candidates.push(home.join(".soundcloud_player.json")); // Python
    }
    for path in candidates {
        if let Ok(text) = fs::read_to_string(&path) {
            let valid = serde_json::from_str::<serde_json::Value>(&text)
                .map(|v| v.get("playlists").map_or(false, |p| p.is_array()))
                .unwrap_or(false);
            if valid {
                return Some(text);
            }
        }
    }
    None
}

#[tauri::command]
fn save_library(app: tauri::AppHandle, json: String) -> Result<(), String> {
    fs::write(library_path(&app)?, json).map_err(|e| e.to_string())
}

fn is_soundcloud_url(url: &str) -> bool {
    [
        "https://soundcloud.com/",
        "https://www.soundcloud.com/",
        "https://m.soundcloud.com/",
    ]
    .iter()
    .any(|prefix| url.starts_with(prefix))
}

/// Follow share links only on SoundCloud hosts. Never request an external redirect.
#[tauri::command]
async fn resolve_soundcloud_link(url: String) -> Option<String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(6))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
        .build()
        .ok()?;
    let mut link = reqwest::Url::parse(&url).ok()?;
    for _ in 0..4 {
        if !link.as_str().starts_with("https://on.soundcloud.com/") {
            return None;
        }
        let response = client.get(link.clone()).send().await.ok()?;
        if !response.status().is_redirection() {
            return None;
        }
        let location = response
            .headers()
            .get(reqwest::header::LOCATION)?
            .to_str()
            .ok()?;
        link = link.join(location).ok()?;
        if is_soundcloud_url(link.as_str()) && link.path().len() > 1 {
            return Some(link.to_string());
        }
    }
    None
}

/// Fetch only the public profile page. Never follow redirects or request audio.
#[tauri::command]
async fn soundcloud_public_likes(handle: String) -> Result<String, String> {
    if handle.is_empty() || handle.len() > 100 || !handle.as_bytes()[0].is_ascii_alphanumeric()
        || !handle.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-')) {
        return Err("Invalid SoundCloud handle".into());
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(10))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
        .build().map_err(|e| e.to_string())?;
    let mut response = client.get(format!("https://soundcloud.com/{handle}/likes"))
        .header(reqwest::header::ACCEPT,"text/html")
        .send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Err(format!("SoundCloud HTTP {}",response.status()));
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if body.len() + chunk.len() > 2 * 1024 * 1024 { return Err("Likes page too large".into()); }
        body.extend_from_slice(&chunk);
    }
    String::from_utf8(body).map_err(|e| e.to_string())
}

/// Titel, Künstler und Cover über SoundClouds oEmbed (in Rust, damit kein CORS stört).
#[tauri::command]
async fn track_info(url: String) -> Option<TrackInfo> {
    if !is_soundcloud_url(&url) {
        return None;
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .user_agent("Mozilla/5.0")
        .build()
        .ok()?;
    let res = client
        .get("https://soundcloud.com/oembed")
        .query(&[("format", "json"), ("url", url.as_str())])
        .send()
        .await
        .ok()?;
    if !res.status().is_success() {
        return None;
    }
    let v: serde_json::Value = res.json().await.ok()?;
    let artist = v["author_name"].as_str().unwrap_or("").to_string();
    let mut title = v["title"].as_str().unwrap_or("").to_string();
    let suffix = format!(" by {artist}");
    if !artist.is_empty() && title.ends_with(&suffix) {
        title.truncate(title.len() - suffix.len());
    }
    Some(TrackInfo {
        title,
        artist,
        thumb: v["thumbnail_url"].as_str().unwrap_or("").to_string(),
    })
}

/// Wird von der Oberfläche aufgerufen, sobald alles geladen ist: Hauptfenster zeigen,
/// Startfenster ausblenden und schließen.
#[tauri::command]
async fn finish_loading(app: tauri::AppHandle) {
    let delay = app.state::<startup::StartupDelay>().remaining();
    tokio::time::sleep(delay).await;
    show_main(&app);
    if let Some(splash) = app.get_webview_window("splash") {
        let _ = splash.eval("document.body.classList.add('hide')");
        tokio::time::sleep(Duration::from_millis(700)).await;
        let _ = splash.close();
    }
}

fn background_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("background.txt"))
}

/// Eigenes Hintergrundbild (als Data-URL-Text) laden.
#[tauri::command]
fn load_background(app: tauri::AppHandle) -> Option<String> {
    let text = fs::read_to_string(background_path(&app).ok()?).ok()?;
    if text.is_empty() { None } else { Some(text) }
}

/// Hintergrundbild speichern. Ein leerer Text entfernt das Bild.
#[tauri::command]
fn save_background(app: tauri::AppHandle, data: String) -> Result<(), String> {
    let path = background_path(&app)?;
    if data.is_empty() {
        let _ = fs::remove_file(path);
        Ok(())
    } else {
        fs::write(path, data).map_err(|e| e.to_string())
    }
}

/// Beendet die App komplett (zum Beispiel aus dem Tray-Menü).
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

const DOWNLOAD_PAGE: &str = "https://www.klickaud.org/en17/";

fn is_allowed_url(url: &str) -> bool {
    if matches!(url, "https://discord.gg/vYraAw9NqH" | DOWNLOAD_PAGE) {
        return true;
    }
    [
        "https://soundcloud.com/",
        "https://www.soundcloud.com/",
        "https://m.soundcloud.com/",
        "https://on.soundcloud.com/",
        "https://instagram.com/",
        "https://www.instagram.com/",
    ]
    .iter()
    .any(|prefix| url.starts_with(prefix))
}

/// Browser OAuth for the desktop client. Bind before opening the browser.
#[tauri::command]
async fn discord_login(challenge: String, app: tauri::AppHandle) -> Result<String, String> {
    if !oauth_identifier(&challenge) { return Err("Invalid PKCE challenge".into()); }
    let url = format!("https://josnlktdcwciilevtced.supabase.co/auth/v1/authorize?provider=discord&redirect_to=http%3A%2F%2F127.0.0.1%3A43692%2Fcallback&code_challenge={challenge}&code_challenge_method=s256");
    browser_login(url, "127.0.0.1:43692", None, app).await
}

fn oauth_identifier(value: &str) -> bool {
    value.len() == 43 && value.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
}

#[tauri::command]
async fn soundcloud_login(url: String, state: String, app: tauri::AppHandle) -> Result<String, String> {
    let parsed = reqwest::Url::parse(&url).map_err(|e| e.to_string())?;
    if parsed.scheme() != "https" || parsed.host_str() != Some("secure.soundcloud.com")
        || parsed.port().is_some() || !parsed.username().is_empty() || parsed.password().is_some()
        || parsed.path() != "/authorize" || parsed.fragment().is_some() || !oauth_identifier(&state)
        || !parsed.query_pairs().any(|(k,v)| k == "state" && v.as_ref() == state)
        || !parsed.query_pairs().any(|(k,v)| k == "redirect_uri" &&
            v == "https://josnlktdcwciilevtced.supabase.co/functions/v1/soundcloud-likes") {
        return Err("Invalid SoundCloud authorization URL".into());
    }
    browser_login(parsed.into(), "127.0.0.1:43693", Some(state), app).await
}

async fn browser_login(
    url: String, address: &'static str, expected_state: Option<String>, app: tauri::AppHandle,
) -> Result<String, String> {
    use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener, time::{timeout, Duration}};
    let listener = TcpListener::bind(address).await.map_err(|e| e.to_string())?;
    let app_handle = app.clone();
    launch_browser(url, app)?;
    timeout(Duration::from_secs(180), async {
        loop {
            let (mut client, _) = listener.accept().await.map_err(|e| e.to_string())?;
            let mut buf = [0; 4096];
            let mut n = 0;
            while n < buf.len() && !buf[..n].windows(4).any(|s| s == b"\r\n\r\n") {
                match timeout(Duration::from_secs(2), client.read(&mut buf[n..])).await {
                    Ok(Ok(size)) if size > 0 => n += size,
                    _ => break,
                }
            }
            let request = String::from_utf8_lossy(&buf[..n]);
            if !request.lines().any(|h| h.eq_ignore_ascii_case(&format!("Host: {address}"))) { continue; }
            let Some(path) = request.split_whitespace().nth(1).filter(|p| p.starts_with("/callback?")) else { continue };
            let Ok(uri) = reqwest::Url::parse(&format!("http://{address}{path}")) else { continue };
            if let Some(state) = &expected_state {
                if !uri.query_pairs().any(|(key,value)| key == "state" && value.as_ref() == state) {
                    let _ = client.write_all(b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n").await;
                    continue;
                }
            }
            let code = uri.query_pairs().find(|(k,_)| k == "code").map(|(_,v)| v.into_owned());
            let _ = client.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n<title>sync</title><body style='background:#090810;color:white;text-align:center;padding:15vh;font:20px system-ui'>Return to sync to check your sign-in.</body>").await;
            if let Some(win) = app_handle.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.set_focus();
            }
            return code.ok_or_else(|| "Login cancelled".to_string());
        }
    }).await.map_err(|_| "Login expired".to_string())?
}

#[tauri::command]
fn mini_player_window(
    window: tauri::Window,
    restore: Option<(u32, u32, bool, bool)>,
) -> Result<Option<(u32, u32, bool, bool)>, String> {
    use tauri::{LogicalSize, PhysicalSize};
    if let Some((width, height, maximized, top)) = restore {
        window.set_size(PhysicalSize::new(width, height)).map_err(|e| e.to_string())?;
        window.set_min_size(Some(LogicalSize::new(980., 620.))).map_err(|e| e.to_string())?;
        window.set_always_on_top(top).map_err(|e| e.to_string())?;
        if maximized { window.maximize().map_err(|e| e.to_string())?; }
        return Ok(None);
    }
    let size = window.inner_size().map_err(|e| e.to_string())?;
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    let top = window.is_always_on_top().map_err(|e| e.to_string())?;
    if maximized { window.unmaximize().map_err(|e| e.to_string())?; }
    window.set_min_size(Some(LogicalSize::new(240., 108.))).map_err(|e| e.to_string())?;
    if let Err(error) = window.set_size(LogicalSize::new(276., 114.)) {
        let _ = window.set_min_size(Some(LogicalSize::new(980., 620.)));
        if maximized { let _ = window.maximize(); }
        return Err(error.to_string());
    }
    Ok(Some((size.width, size.height, maximized, top)))
}

#[tauri::command]
fn pin_mini_player(window: tauri::Window, enabled: bool) -> Result<(), String> {
    window.set_always_on_top(enabled).map_err(|e| e.to_string())
}

/// Öffnet einen (erlaubten) Link im Standard-Browser.
#[tauri::command]
fn open_url(url: String, app: tauri::AppHandle) -> Result<(), String> {
    if !is_allowed_url(&url) {
        return Err("Link nicht erlaubt".into());
    }
    launch_browser(url, app)
}

fn launch_browser(url: String, app: tauri::AppHandle) -> Result<(), String> {
    #[cfg(not(target_os = "windows"))]
    let _ = app;
    #[cfg(target_os = "windows")]
    {
        if url == DOWNLOAD_PAGE {
            return open_download_in_background(&app);
        }
        use std::os::windows::process::CommandExt;
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url.as_str()])
            .creation_flags(0x0800_0000)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open").arg(&url).spawn().map(|_| ()).map_err(|e| e.to_string())
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open").arg(&url).spawn().map(|_| ()).map_err(|e| e.to_string())
    }
}

#[cfg(target_os = "windows")]
fn open_download_in_background(app: &tauri::AppHandle) -> Result<(), String> {
    use windows::{
        core::{w, HSTRING, PCWSTR},
        Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNOACTIVATE},
    };

    let temporary_topmost = app.get_webview_window("main").filter(|window| {
        window.is_always_on_top().ok() == Some(false) && window.set_always_on_top(true).is_ok()
    });
    let target = HSTRING::from(DOWNLOAD_PAGE);
    // Browser protocol handlers may activate anyway, so keep sync above them briefly.
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &target,
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNOACTIVATE,
        )
    };
    if result.0 as isize <= 32 {
        if let Some(window) = temporary_topmost {
            let _ = window.set_always_on_top(false);
        }
        return Err("Der Browser konnte nicht geöffnet werden".into());
    }
    if let Some(window) = temporary_topmost {
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_millis(1800)).await;
            let _ = window.set_always_on_top(false);
        });
    }
    Ok(())
}

struct Stats(Mutex<System>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ResourceUsage {
    cpu: f32,
    memory_mb: f32,
    processes: usize,
}

/// CPU und RAM der App (Hauptprozess plus alle WebView2-Prozesse darunter).
#[tauri::command]
fn resource_usage(state: tauri::State<Stats>) -> ResourceUsage {
    let mut sys = match state.0.lock() {
        Ok(guard) => guard,
        Err(poisoned) => poisoned.into_inner(),
    };
    sys.refresh_processes(ProcessesToUpdate::All, true);

    let me = Pid::from_u32(std::process::id());
    let mut ids: HashSet<Pid> = HashSet::new();
    ids.insert(me);
    loop {
        let mut added = false;
        for (pid, process) in sys.processes() {
            if !ids.contains(pid) {
                if let Some(parent) = process.parent() {
                    if ids.contains(&parent) {
                        ids.insert(*pid);
                        added = true;
                    }
                }
            }
        }
        if !added {
            break;
        }
    }

    let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1) as f32;
    let mut cpu = 0.0_f32;
    let mut memory = 0_u64;
    for id in &ids {
        if let Some(process) = sys.process(*id) {
            cpu += process.cpu_usage();
            memory += process.memory();
        }
    }
    ResourceUsage {
        cpu: (cpu / cores * 10.0).round() / 10.0,
        memory_mb: (memory as f32 / 1_048_576.0 * 10.0).round() / 10.0,
        processes: ids.len(),
    }
}

/// Windows-Benutzername für die Anzeige "c:/name" in der Titelleiste.
#[tauri::command]
fn get_username() -> String {
    std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_else(|_| "user".to_string())
}

const TRAY_ID: &str = "sync-tray";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct TrayLabels {
    show: String,
    play_pause: String,
    next: String,
    prev: String,
    quit: String,
}

fn build_tray_menu(app: &tauri::AppHandle, l: &TrayLabels) -> tauri::Result<Menu<tauri::Wry>> {
    let show = MenuItem::with_id(app, "show", &l.show, true, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", &l.play_pause, true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next", &l.next, true, None::<&str>)?;
    let prev = MenuItem::with_id(app, "prev", &l.prev, true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", &l.quit, true, None::<&str>)?;
    Menu::with_items(app, &[&show, &toggle, &next, &prev, &sep, &quit])
}

fn show_main(app: &tauri::AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        if main.show().is_ok() {
            let _ = main.unminimize();
            let _ = main.set_focus();
            app.state::<startup::StartupDelay>().mark_opened();
        }
    }
}

/// Menü-Texte des Tray-Symbols in der gewählten Sprache setzen.
#[tauri::command]
fn set_tray_labels(app: tauri::AppHandle, labels: TrayLabels) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let menu = build_tray_menu(&app, &labels).map_err(|e| e.to_string())?;
        tray.set_menu(Some(menu)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Tooltip des Tray-Symbols (laufender Titel).
#[tauri::command]
fn set_tray_tooltip(app: tauri::AppHandle, text: String) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(text));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(windows)]
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--startup-console")) {
        let _ = startup::draw_console();
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(presence::Presence::default())
        .manage(Stats(Mutex::new(System::new())))
        .setup(|app| {
            app.manage(startup::begin(app.handle()));
            #[cfg(windows)]
            media::setup(app.handle());
            // Sicherheitsnetz: Falls die Oberfläche nie "fertig" meldet, nach 15 s trotzdem anzeigen
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(15));
                if let Some(main) = handle.get_webview_window("main") {
                    if !main.is_visible().unwrap_or(true) {
                        show_main(&handle);
                    }
                }
                if let Some(splash) = handle.get_webview_window("splash") {
                    let _ = splash.close();
                }
            });

            // System Tray: direkt in Rust angelegt, damit das Symbol zuverlässig erscheint
            let labels = TrayLabels {
                show: "Open sync".into(),
                play_pause: "Play / Pause".into(),
                next: "Next".into(),
                prev: "Previous".into(),
                quit: "Quit".into(),
            };
            let menu = build_tray_menu(app.handle(), &labels)?;
            let mut tray = TrayIconBuilder::with_id(TRAY_ID)
                .tooltip("Sync")
                .menu(&menu)
                .menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => show_main(app),
                    "quit" => app.exit(0),
                    other => {
                        let _ = app.emit("tray-action", other.to_string());
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            presence::discord_presence,
            media::set_media_track,
            load_library,
            save_library,
            track_info,
            soundcloud_public_likes,
            resolve_soundcloud_link,
            finish_loading,
            load_background,
            save_background,
            quit_app,
            open_url,
            discord_login,
            soundcloud_login,
            mini_player_window,
            pin_mini_player,
            resource_usage,
            get_username,
            set_tray_labels,
            set_tray_tooltip
        ])
        .run(tauri::generate_context!())
        .expect("Sync konnte nicht gestartet werden");
}
