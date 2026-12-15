export const uid = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

export function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function titleFromUrl(url: string): string {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).join(' / ').replace(/-/g, ' ')
  } catch {
    return url
  }
}

export const hiRes = (url: string): string => url.replace('-large', '-t500x500')
