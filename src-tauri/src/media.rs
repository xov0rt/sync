use serde::Deserialize;

#[derive(Deserialize)]
pub struct MediaTrack {
    title: String,
    artist: String,
    playing: bool,
}

#[cfg(windows)]
mod desktop {
    use super::*;
    use tauri::{Emitter, Manager};
    use windows::{
        core::{factory, HSTRING},
        Foundation::TypedEventHandler,
        Media::{
            MediaPlaybackStatus, MediaPlaybackType, SystemMediaTransportControls,
            SystemMediaTransportControlsButton as Button,
            SystemMediaTransportControlsButtonPressedEventArgs,
        },
        Win32::{Foundation::HWND, System::WinRT::ISystemMediaTransportControlsInterop},
    };

    pub struct MediaControls(SystemMediaTransportControls);

    impl MediaControls {
        pub fn register(app: &tauri::AppHandle) -> Option<Self> {
            let main = app.get_webview_window("main")?;
            let hwnd = main.hwnd().ok()?;
            let interop =
                factory::<SystemMediaTransportControls, ISystemMediaTransportControlsInterop>()
                    .ok()?;
            let controls: SystemMediaTransportControls =
                unsafe { interop.GetForWindow(HWND(hwnd.0)) }.ok()?;
            controls.SetIsEnabled(false).ok()?;
            controls.SetIsPlayEnabled(true).ok()?;
            controls.SetIsPauseEnabled(true).ok()?;
            controls.SetIsNextEnabled(true).ok()?;
            controls.SetIsPreviousEnabled(true).ok()?;
            controls
                .ButtonPressed(&TypedEventHandler::<
                    SystemMediaTransportControls,
                    SystemMediaTransportControlsButtonPressedEventArgs,
                >::new(move |_, args| {
                    let Some(args) = args.as_ref() else {
                        return Ok(());
                    };
                    let action = match args.Button()? {
                        Button::Play => "play",
                        Button::Pause => "pause",
                        Button::Next => "next",
                        Button::Previous => "prev",
                        _ => return Ok(()),
                    };
                    let _ = main.emit("tray-action", action);
                    Ok(())
                }))
                .ok()?;
            Some(Self(controls))
        }

        pub fn update(&self, track: Option<MediaTrack>) -> windows::core::Result<()> {
            let display = self.0.DisplayUpdater()?;
            if let Some(track) = track {
                display.SetType(MediaPlaybackType::Music)?;
                let music = display.MusicProperties()?;
                music.SetTitle(&HSTRING::from(track.title))?;
                music.SetArtist(&HSTRING::from(track.artist))?;
                display.Update()?;
                self.0.SetPlaybackStatus(if track.playing {
                    MediaPlaybackStatus::Playing
                } else {
                    MediaPlaybackStatus::Paused
                })?;
                self.0.SetIsEnabled(true)?;
            } else {
                self.0.SetIsEnabled(false)?;
                display.ClearAll()?;
                display.Update()?;
                self.0.SetPlaybackStatus(MediaPlaybackStatus::Stopped)?;
            }
            Ok(())
        }
    }
}

#[cfg(windows)]
pub fn setup(app: &tauri::AppHandle) {
    use tauri::Manager;
    app.manage(desktop::MediaControls::register(app));
}

#[tauri::command]
pub fn set_media_track(_app: tauri::AppHandle, track: Option<MediaTrack>) -> Result<(), String> {
    #[cfg(windows)]
    {
        use tauri::Manager;
        if let Some(controls) = _app.state::<Option<desktop::MediaControls>>().inner() {
            controls.update(track).map_err(|error| error.to_string())?;
        }
    }
    #[cfg(not(windows))]
    let _ = track;
    Ok(())
}
