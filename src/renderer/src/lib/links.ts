import { invoke } from '@tauri-apps/api/core'

export const DOWNLOAD_PAGE = 'https://www.klickaud.org/en17/'

export const SC_LINK = /^https:\/\/(www\.|m\.|on\.)?soundcloud\.com\/\S+$/i

function normalizePrivateLink(input: string): string {
  const url = new URL(input)
  const secret = url.searchParams.get("secret_token")
  if (SC_LINK.test(url.href) && url.hostname !== "on.soundcloud.com" && secret && /^s-[A-Za-z0-9]+$/.test(secret)) {
    const segments = url.pathname.split("/").filter(Boolean)
    if (!segments.at(-1)?.startsWith("s-")) url.pathname = "/" + [...segments, secret].join("/")
    url.searchParams.delete("secret_token")
  }
  return url.href
}

export async function resolveSoundCloudLink(input: string): Promise<string> {
  const url = new URL(input)
  if (url.hostname !== 'on.soundcloud.com') return normalizePrivateLink(url.href)
  const resolved = await invoke<string | null>('resolve_soundcloud_link', { url: url.href })
  if (!resolved) throw new Error('Invalid SoundCloud share link')
  return normalizePrivateLink(resolved)
}

/** The embedded player expects the secret as a query parameter. Keep stored share URLs intact. */
export function soundCloudWidgetTarget(link: string): string {
  if (!SC_LINK.test(link)) return link
  const url = new URL(link)
  const parts = url.pathname.split('/').filter(Boolean)
  const secret = parts.at(-1)
  if (!secret || !/^s-[A-Za-z0-9]+$/.test(secret)) return link
  url.pathname = '/' + parts.slice(0, -1).join('/')
  url.searchParams.set('secret_token', secret)
  url.hash = ''
  return url.href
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
