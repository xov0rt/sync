import { invoke } from '@tauri-apps/api/core'

/** Kontakt (Instagram) */
export const CONTACT_URL = 'https://www.instagram.com/vampyrska/'

/** Öffnet einen Link im Standard-Browser (nur SoundCloud und Instagram sind erlaubt). */
export function openUrl(url: string | undefined | null): void {
  if (!url) return
  void invoke('open_url', { url }).catch(() => undefined)
}

/** Profil-Link des Künstlers aus dem Track-Link, z. B. https://soundcloud.com/forss */
export function artistUrl(trackUrl: string): string | null {
  try {
    const u = new URL(trackUrl)
    if (!['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'].includes(u.hostname)) return null
    const first = u.pathname.split('/').filter(Boolean)[0]
    return first ? `${u.origin}/${first}` : null
  } catch {
    return null
  }
}
