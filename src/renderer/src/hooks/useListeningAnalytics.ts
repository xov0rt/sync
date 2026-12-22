import { useEffect, useRef } from 'react'
import type { ListeningTrack } from '../types'

export function useListeningAnalytics(
  ready: boolean,
  url: string | undefined,
  title: string | undefined,
  artist: string | undefined,
  record: (elapsed: number, track: ListeningTrack | null) => void
): void {
  const recorder = useRef(record)
  recorder.current = record
  const sample = useRef<{ time: number; track: ListeningTrack | null } | null>(null)

  useEffect(() => {
    if (!ready) return

    const track = url && title ? { url, title, artist: artist ?? '' } : null
    const sampleNow = () => {
      const now = Date.now()
      const previous = sample.current
      sample.current = { time: now, track }
      if (!previous) return
      const elapsed = now - previous.time
      // Ignore sleep, major clock changes and long pauses in the webview timer.
      if (elapsed > 0 && elapsed <= 30_000) recorder.current(elapsed, previous.track)
    }

    sampleNow()
    const timer = window.setInterval(sampleNow, 5000)
    return () => window.clearInterval(timer)
  }, [ready, url, title, artist])
}
