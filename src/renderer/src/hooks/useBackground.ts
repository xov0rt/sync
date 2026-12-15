import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { fileToBackground } from '../lib/background'

/**
 * Eigenes Hintergrundbild: wird als Datei im App-Datenordner gespeichert (nicht in der Bibliothek).
 * Bei `enabled = false` (Lower RAM Usage) wird das Bild gar nicht erst im Speicher gehalten.
 */
export function useBackground(enabled: boolean) {
  const [image, setImage] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) {
      setImage(null)
      return
    }
    let alive = true
    invoke<string | null>('load_background')
      .then((data) => {
        if (alive) setImage(data || null)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [enabled])

  return {
    image,
    choose: async (file: File): Promise<void> => {
      const data = await fileToBackground(file)
      await invoke('save_background', { data })
      if (enabled) setImage(data)
    },
    clear: async (): Promise<void> => {
      await invoke('save_background', { data: '' })
      setImage(null)
    }
  }
}
