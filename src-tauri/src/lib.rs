use serde::Serialize;
use std::{collections::HashSet, fs, path::PathBuf, sync::Mutex, time::Duration};
use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::Manager;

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
fn finish_loading(app: tauri::AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
    if let Some(splash) = app.get_webview_window("splash") {
        let _ = splash.eval("document.body.classList.add('hide')");
    }
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(700));
        if let Some(splash) = app.get_webview_window("splash") {
            let _ = splash.close();
        }
    });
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

fn is_allowed_url(url: &str) -> bool {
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

/// Öffnet einen (erlaubten) Link im Standard-Browser.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !is_allowed_url(&url) {
        return Err("Link nicht erlaubt".into());
    }
    #[cfg(target_os = "windows")]
    {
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(Stats(Mutex::new(System::new())))
        .setup(|app| {
            // Sicherheitsnetz: Falls die Oberfläche nie "fertig" meldet, nach 15 s trotzdem anzeigen
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(15));
                if let Some(main) = handle.get_webview_window("main") {
                    if !main.is_visible().unwrap_or(true) {
                        let _ = main.show();
                    }
                }
                if let Some(splash) = handle.get_webview_window("splash") {
                    let _ = splash.close();
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_library,
            save_library,
            track_info,
            finish_loading,
            load_background,
            save_background,
            quit_app,
            open_url,
            resource_usage
        ])
        .run(tauri::generate_context!())
        .expect("Sync konnte nicht gestartet werden");
}
