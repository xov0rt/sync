import type { TrackRef } from '../types'

const key = 'sync.playback.v1'
export interface PlaybackBookmark extends TrackRef {
  position: number
  duration: number
}
export interface PlaybackState {
  track: PlaybackBookmark | null
  queue: TrackRef[]
}

function isTrackRef(value: unknown): value is TrackRef {
  if (!value || typeof value !== 'object') return false
  const ref = value as Partial<TrackRef>
  return typeof ref.plId === 'string' && typeof ref.url === 'string'
}

export function readPlayback(): PlaybackState {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    const track = saved?.track
    return {
      track: isTrackRef(track) && Number.isFinite(saved.track.position) && saved.track.position >= 0
        && Number.isFinite(saved.track.duration) && saved.track.duration >= 0 ? saved.track : null,
      queue: Array.isArray(saved?.queue) ? saved.queue.filter(isTrackRef) : []
    }
  } catch {
    return { track: null, queue: [] }
  }
}

export function savePlayback(value: PlaybackState): void {
  try { localStorage.setItem(key,JSON.stringify(value)) } catch {}
}
