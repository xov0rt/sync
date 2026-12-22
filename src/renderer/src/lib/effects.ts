import type { Settings } from '../types'

export interface Effects {
  /** Glas-Unschärfe hinter Flächen */
  blur: boolean
  /** Unscharfes Cover im Header der Playlist */
  coverBg: boolean
  /** Hintergrundbilder (eigenes Bild und Theme-Hintergrund) */
  images: boolean
  /** Dauer-Animationen (Verläufe, Equalizer, Pulse) */
  animations: boolean
  snow: boolean
  snowDrifts: boolean
  crossfade: boolean
}

/** Welche Funktionen tatsächlich aktiv sind (Lower RAM Usage schaltet alles ab). */
export function effectiveEffects(s: Settings): Effects {
  const on = !s.lowRam
  return {
    blur: on && s.ramBlur,
    coverBg: on && s.ramCoverBg,
    images: on && s.ramImages,
    animations: on && s.ramAnimations,
    snow: on && s.snow,
    snowDrifts: on && s.snowDrifts,
    crossfade: on
  }
}
