import { invoke } from '@tauri-apps/api/core'

export const DOWNLOAD_PAGE = 'https://www.klickaud.org/en17/'

export const SC_LINK = /^https:\/\/(www\.|m\.|on\.)?soundcloud\.com\/\S+$/i

export async function resolveSoundCloudLink(input: string): Promise<string> {
  const url = new URL(input)
  if (url.hostname !== 'on.soundcloud.com') return url.href
  const resolved = await invoke<string | null>('resolve_soundcloud_link', { url: url.href })
  if (!resolved) throw new Error('Invalid SoundCloud share link')
  return resolved
}

export function isSoundCloudSet(url: string): boolean {
  return SC_LINK.test(url) && /^\/[^/]+\/sets\/[^/]+/i.test(new URL(url).pathname)
}

export function platform(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    if (/(^|\.)soundcloud\.com$/.test(host)) return 'SoundCloud'
    if (/(^|\.)spotify\.com$/.test(host) || host === 'spotify.link') return 'Spotify'
    return host
  } catch {
    return ''
  }
}

/** Kontakt (Instagram) */
export const CONTACT_URL = 'https://www.instagram.com/vampyrska/'

/** Öffnet einen Link im Standard-Browser (nur erlaubte Ziele). */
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
