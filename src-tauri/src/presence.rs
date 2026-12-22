use serde::Deserialize;
use serde_json::{json, Value};
use std::io::{self, ErrorKind};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[derive(Deserialize)]
pub struct Track {
    title: String,
    artist: String,
    art: String,
    position: u64,
    duration: u64,
}

const INVITE: &str = "https://discord.gg/N4KyAX5bbP";

fn label(value: &str) -> String {
    let text: String = value.trim().chars().take(128).collect();
    if text.is_empty() {
        "sync".into()
    } else if text.chars().count() == 1 {
        format!("{text}\u{200b}")
    } else {
        text
    }
}

fn activity(track: Track) -> Value {
    let title = label(&track.title);
    let artist = label(&track.artist);
    let mut value = json!({
        "type":2, "status_display_type":1, "details":title, "state":artist,
        "buttons":[{"label":"Download sync","url":"https://github.com/xov0rt/sync/releases"},
                   {"label":"Join Discord","url":INVITE}]
    });
    // Only public SoundCloud artwork. Never forward a local file, data URL or a signed query.
    if let Ok(url) = reqwest::Url::parse(&track.art) {
        if url.scheme() == "https"
            && url.host_str().is_some_and(|h| h.ends_with(".sndcdn.com"))
            && url.username().is_empty()
            && url.password().is_none()
            && url.query().is_none()
            && url.fragment().is_none()
            && track.art.len() <= 256
        {
            value["assets"] =
                json!({ "large_image": url.as_str(), "large_text": title, "large_url": INVITE });
        }
    }
    if track.duration > track.position && track.duration < 604800000 {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis() as u64;
        let start = now.saturating_sub(track.position);
        value["timestamps"] = json!({"start":start/1000,"end":(start+track.duration)/1000});
    }
    value
}

#[cfg(windows)]
mod ipc {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::windows::named_pipe::{ClientOptions, NamedPipeClient};
    use tokio::sync::watch;
    use tokio::time::timeout;

    async fn send(pipe: &mut NamedPipeClient, op: u32, bytes: &[u8]) -> io::Result<()> {
        let mut frame = Vec::with_capacity(bytes.len() + 8);
        frame.extend(op.to_le_bytes());
        frame.extend((bytes.len() as u32).to_le_bytes());
        frame.extend(bytes);
        pipe.write_all(&frame).await
    }

    async fn exchange(pipe: &mut NamedPipeClient, op: u32, payload: Value) -> io::Result<()> {
        send(pipe, op, payload.to_string().as_bytes()).await?;
        loop {
            let code = pipe.read_u32_le().await?;
            let len = pipe.read_u32_le().await? as usize;
            if len > 65536 || code == 2 {
                return Err(ErrorKind::InvalidData.into());
            }
            let mut buf = vec![0; len];
            pipe.read_exact(&mut buf).await?;
            if code == 3 {
                send(pipe, 4, &buf).await?;
                continue;
            }
            if code == 4 && op == 3 {
                return Ok(());
            }
            if code != 1 {
                continue;
            }
            let msg: Value = serde_json::from_slice(&buf)?;
            if msg["evt"] == "ERROR" {
                return Err(ErrorKind::InvalidData.into());
            }
            if (op == 0 && msg["evt"] == "READY") || (op == 1 && msg["nonce"] == payload["nonce"]) {
                return Ok(());
            }
        }
    }

    async fn update(
        socket: &mut Option<NamedPipeClient>,
        current: &Value,
        nonce: u64,
    ) -> io::Result<()> {
        if socket.is_none() {
            if current.is_null() {
                return Ok(());
            }
            let mut pipe = (0..10)
                .find_map(|i| {
                    ClientOptions::new()
                        .open(format!(r"\\.\pipe\discord-ipc-{i}"))
                        .ok()
                })
                .ok_or(ErrorKind::NotFound)?;
            exchange(
                &mut pipe,
                0,
                json!({"v":1,"client_id":"1584719623322865776"}),
            )
            .await?;
            *socket = Some(pipe);
        }
        let cmd = json!({"cmd":"SET_ACTIVITY","nonce":nonce.to_string(),
            "args":{"pid":std::process::id(),"activity":current}});
        exchange(socket.as_mut().unwrap(), 1, cmd).await
    }

    pub async fn run(mut rx: watch::Receiver<Value>) {
        let mut socket: Option<NamedPipeClient> = None;
        let mut nonce = 0u64;
        loop {
            let changed = if socket.is_none() && rx.borrow().is_null() {
                rx.changed().await
            } else {
                match timeout(Duration::from_secs(15), rx.changed()).await {
                    Ok(result) => result,
                    Err(_) => {
                        if let Some(pipe) = socket.as_mut() {
                            if !matches!(
                                timeout(Duration::from_secs(3), exchange(pipe, 3, json!({}))).await,
                                Ok(Ok(()))
                            ) {
                                socket = None;
                            } else {
                                continue;
                            }
                        }
                        Ok(())
                    }
                }
            };
            if changed.is_err() {
                break;
            }
            let current = rx.borrow_and_update().clone();
            nonce += 1;
            if !matches!(
                timeout(Duration::from_secs(3), update(&mut socket, &current, nonce)).await,
                Ok(Ok(()))
            ) || current.is_null()
            {
                socket = None;
            }
        }
    }
}

#[derive(Default)]
pub struct Presence(std::sync::OnceLock<tokio::sync::watch::Sender<Value>>);

#[tauri::command]
pub fn discord_presence(state: tauri::State<'_, Presence>, track: Option<Track>) {
    #[cfg(windows)]
    {
        if track.is_none() && state.0.get().is_none() {
            return;
        }
        let tx = state.0.get_or_init(|| {
            let (tx, rx) = tokio::sync::watch::channel(Value::Null);
            tauri::async_runtime::spawn(ipc::run(rx));
            tx
        });
        tx.send_replace(track.map(activity).unwrap_or(Value::Null));
    }
}
