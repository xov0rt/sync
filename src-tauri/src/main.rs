// Verhindert unter Windows das zusätzliche Konsolenfenster (im Release-Build)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    cloudplayer_lib::run()
}
