import { invoke } from '@tauri-apps/api/core'

let pending: Promise<void> | null = null

/**
 * Meldet, dass die App fertig geladen ist: Das Hauptfenster erscheint und das kleine
 * Startfenster blendet aus (frühestens `minVisibleMs` nach dem Programmstart).
 * Das Promise ist erledigt, sobald der Übergang abgeschlossen ist.
 */
export function hideSplash(minVisibleMs = 1800): Promise<void> {
  if (pending) return pending
  const wait = Math.max(0, minVisibleMs - performance.now())
  pending = new Promise<void>((resolve) => {
    window.setTimeout(() => {
      void invoke('finish_loading')
        .catch(() => undefined)
        .then(() => window.setTimeout(resolve, 900))
    }, wait)
  })
  return pending
}
