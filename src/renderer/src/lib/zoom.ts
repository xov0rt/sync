import { getCurrentWebview } from '@tauri-apps/api/webview'

/** Skaliert die gesamte Oberfläche (wie Browser-Zoom). Fällt bei Fehlern auf CSS-Zoom zurück. */
export async function applyZoom(factor: number): Promise<void> {
  try {
    await getCurrentWebview().setZoom(factor)
    document.documentElement.style.removeProperty('zoom')
  } catch {
    document.documentElement.style.setProperty('zoom', String(factor))
  }
}
