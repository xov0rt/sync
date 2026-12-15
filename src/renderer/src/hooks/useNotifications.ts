import { useEffect, useRef } from 'react'
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification'
import type { Now } from './usePlayer'

/** Meldung beim Titelwechsel, aber nur wenn das Fenster nicht im Vordergrund ist. */
export function useNotifications(enabled: boolean, now: Now | null, playing: boolean): void {
  const last = useRef('')

  useEffect(() => {
    if (!enabled || !playing || !now?.title) return
    const key = `${now.title}|${now.artist}`
    if (key === last.current) return
    const title = now.title
    const body = now.artist || 'SoundCloud'
    // Kurz warten: Titel und Künstler werden beim Start noch einmal aktualisiert
    const timer = window.setTimeout(() => {
      void (async () => {
        if (document.hasFocus()) {
          last.current = key
          return
        }
        try {
          let ok = await isPermissionGranted()
          if (!ok) ok = (await requestPermission()) === 'granted'
          if (ok) {
            sendNotification({ title, body })
            last.current = key
          }
        } catch (err) {
          console.error('Benachrichtigung:', err)
        }
      })()
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [enabled, playing, now?.title, now?.artist])
}
