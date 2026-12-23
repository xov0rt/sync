export interface Track {
  fromSet?: boolean
  url: string
  title: string
  artist: string
  thumb: string
  /** Eigenes Cover (Data-URL), ersetzt das SoundCloud-Cover */
  cover?: string
}

export interface TrackRef {
  plId: string
  url: string
}

export interface Playlist {
  modifiedAt?: number
  sourceUrl?: string
  id: string
  name: string
  description?: string
  /** Eigenes Playlist-Cover (Data-URL) */
  cover?: string
  tracks: Track[]
}

export type ThemeId = 'default' | 'bw' | 'slopify' | 'winter' | 'sakura'
export type ThemeMode = 'dark' | 'light'

export type Language = 'de' | 'en' | 'zh' | 'ru' | 'fr'

export interface Settings {
  theme: ThemeId
  mode: ThemeMode
  customCursor: boolean
  language: Language
  /** Zoomfaktor der Oberfläche: 0.8, 0.9, 1, 1.1 oder 1.2 */
  zoom: number
  windowGlow: boolean
  startupStyle: 'terminal' | 'splash' | 'none'
  /** Crossfade in Sekunden, 0 = aus (0 bis 5) */
  crossfade: number
  /** Transparenz des eigenen Hintergrundbilds in Prozent (0 bis 100) */
  bgTransparency: number
  /** Transparenz des ganzen Fensters in Prozent (0 bis 60) */
  windowTransparency: number
  discordPresence: boolean
  notifications: boolean
  /** Zusätzlichen Tray-Button anzeigen */
  minimizeToTray: boolean
  /** Weiches Scrollen mit Nachlauf */
  smoothScroll: boolean
  /** Schneefall im Winter-Theme */
  snow: boolean
  /** Kleine Schneehaufen auf der Player-Leiste im Winter-Theme */
  snowDrifts: boolean
  sakuraPetals: boolean
  /** Lower RAM Usage: schaltet alles Speicherhungrige auf einmal aus */
  lowRam: boolean
  /** Einzelne speicherintensive Funktionen (true = an, wirkt nur wenn lowRam aus ist) */
  ramBlur: boolean
  ramCoverBg: boolean
  ramImages: boolean
  ramAnimations: boolean
  /** Kennung des zuletzt gesehenen Changelog-Eintrags */
  seenChangelog?: string
}

export interface ListeningTrack {
  url: string
  title: string
  artist: string
}

export interface ListeningAnalytics {
  usageMs: number
  musicMs: number
  tracks: Record<string, { title: string; artist: string; ms: number }>
}

export interface Library {
  analytics?: ListeningAnalytics
  likedUrls?: string[]
  recentTracks?: TrackRef[]
  listeningHistory?: (TrackRef & { playedAt: number })[]
  playlists: Playlist[]
  volume: number
  settings?: Settings
}

export type RepeatMode = 'off' | 'all' | 'one'

export interface TrackInfo {
  title: string
  artist: string
  thumb: string
}

export interface CloudApi {
  loadLibrary(): Promise<Library | null>
  saveLibrary(lib: Library): Promise<boolean>
  trackInfo(url: string): Promise<TrackInfo | null>
}

declare global {
  interface Window {
    api: CloudApi
  }
}
