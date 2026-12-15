import { invoke } from '@tauri-apps/api/core'
import type { CloudApi, Library, TrackInfo } from '../types'

// Ersetzt die frühere Electron-Brücke (preload). Die Oberfläche greift weiter auf
// window.api zu, die Aufrufe gehen jetzt an die Rust-Befehle in src-tauri/src/lib.rs.
const api: CloudApi = {
  async loadLibrary() {
    try {
      const raw = await invoke<string | null>('load_library')
      return raw ? (JSON.parse(raw) as Library) : null
    } catch {
      return null
    }
  },
  async saveLibrary(lib) {
    try {
      await invoke('save_library', { json: JSON.stringify(lib) })
      return true
    } catch {
      return false
    }
  },
  async trackInfo(url) {
    try {
      return await invoke<TrackInfo | null>('track_info', { url })
    } catch {
      return null
    }
  }
}

window.api = api
