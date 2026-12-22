import { useEffect, useRef } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

export interface TrayLabels {
  show: string
  playPause: string
  next: string
  prev: string
  quit: string
}

export interface TrayActions {
  toggle: () => void
  play: () => void
  pause: () => void
  next: () => void
  prev: () => void
}

/**
 * System-Tray: Das Symbol wird direkt in Rust angelegt (src-tauri/src/lib.rs), damit es zuverlässig
 * erscheint. Hier werden nur Menü-Texte, Tooltip und die Klicks auf Play/Pause, Weiter und Zurück verbunden.
 */
export function useTray(labels: TrayLabels, actions: TrayActions, tooltip: string): void {
  const actionsRef = useRef(actions)
  actionsRef.current = actions

  // Klicks aus dem Tray-Menü
  useEffect(() => {
    let off: (() => void) | null = null
    let cancelled = false
    void listen<string>('tray-action', (e) => {
      const a = actionsRef.current
      if (e.payload === 'toggle') a.toggle()
      else if (e.payload === 'play') a.play()
      else if (e.payload === 'pause') a.pause()
      else if (e.payload === 'next') a.next()
      else if (e.payload === 'prev') a.prev()
    }).then((un) => {
      if (cancelled) un()
      else off = un
    })
    return () => {
      cancelled = true
      off?.()
    }
  }, [])

  // Menü-Texte in der gewählten Sprache
  useEffect(() => {
    void invoke('set_tray_labels', { labels }).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels.show, labels.playPause, labels.next, labels.prev, labels.quit])

  // Tooltip zeigt den laufenden Titel
  useEffect(() => {
    void invoke('set_tray_tooltip', { text: tooltip }).catch(() => undefined)
  }, [tooltip])
}
