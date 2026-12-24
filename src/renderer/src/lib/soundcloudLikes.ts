import type { Track } from '../types'

export const SOUNDCLOUD_LIKES_ID = 'soundcloud-likes'

export function normalizeLikesProfile(input: string): string | null {
  const value = input.trim()
  const handle = /^(?:@)?([a-z0-9][a-z0-9_-]{0,99})$/i.exec(value)?.[1]
  if (handle) return handle.toLowerCase()
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || !['soundcloud.com','www.soundcloud.com','m.soundcloud.com'].includes(url.host) ||
      url.username || url.password) return null
    return /^\/([a-z0-9][a-z0-9_-]{0,99})(?:\/likes)?\/?$/i.exec(url.pathname)?.[1].toLowerCase() ?? null
  } catch { return null }
}

const entities: Record<string,string> = { amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ' }
function decodeHtml(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(original, key: string) => {
    if (!key.startsWith('#')) return entities[key] ?? original
    const code = key[1].toLowerCase() === 'x' ? Number.parseInt(key.slice(2),16) : Number(key.slice(1))
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : original
  }).trim()
}

export function parsePublicLikes(html: string): { tracks: Track[]; total: number | null } {
  const section = /<section\b[^>]*>\s*<h2\b[^>]*>Tracks and playlists liked by [^<]+<\/h2>([\s\S]*?)<\/section>/i.exec(html)?.[1]
  const seen = new Set<string>()
  const tracks: Track[] = []
  if (section) {
    for (const match of section.matchAll(/<a itemprop="url" href="(\/[a-z\d_-]+\/[a-z\d_-]+)">([^<]+)<\/a>\s*by\s*<a\b[^>]*>([^<]*)<\/a>/gi)) {
      const url = 'https://soundcloud.com' + match[1]
      if (seen.has(url)) continue
      seen.add(url)
      tracks.push({ url,title:decodeHtml(match[2]),artist:decodeHtml(match[3]),thumb:'' })
    }
  }
  const total = /"likes_count"\s*:\s*(\d+)/.exec(html)?.[1]
  if (!section && total !== '0') throw new Error('Public likes preview missing')
  return {tracks,total:total === undefined ? null : Number(total)}
}
