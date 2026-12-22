import { useEffect, useRef } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { Now } from './usePlayer'

export function useDiscordPresence(enabled: boolean, playing: boolean, now: Now | null, position: number, duration: number) {
  const active = enabled && playing && !!now
  const previous = useRef<{ now: Now; start: number; duration: number } | null>(null)
  const offset = active ? Math.round((Date.now() - position) / 3000) : 0
  useEffect(() => {
    const clear = () => { void invoke('discord_presence', { track: null }).catch(() => {}) }
    clear()
    window.addEventListener('pagehide', clear)
    return () => {
      window.removeEventListener('pagehide', clear)
      previous.current = null
      clear()
    }
  }, [])

  useEffect(() => {
    if (!active || !now) {
      if (previous.current) {
        previous.current = null
        void invoke('discord_presence', { track: null }).catch(() => {})
      }
      return
    }
    const start = Date.now() - position
    const prev = previous.current
    if (prev && prev.now === now && Math.abs(prev.start - start) < 2500 && prev.duration === duration) return
    const timer = window.setTimeout(() => {
      previous.current = { now, start, duration }
      void invoke('discord_presence', { track: {
        title: now.title, artist: now.artist, art: now.art?.startsWith('https://') ? now.art : '',
        position: Math.max(0, Math.round(Date.now() - start)), duration: Math.max(0, Math.round(duration))
      } }).catch(() => { previous.current = null })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [active, now, duration, offset])
}
