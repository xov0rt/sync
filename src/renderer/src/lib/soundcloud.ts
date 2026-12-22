// Minimale Typen für die offizielle SoundCloud-Widget-API (https://w.soundcloud.com/player/api.js)
export interface SCSound {
  title: string
  duration: number
  artwork_url: string | null
  permalink_url?: string
  secret_token?: string
  user?: { username: string; avatar_url?: string }
}

export interface SCProgress {
  currentPosition: number
  relativePosition: number
}

export interface SCWidget {
  bind(event: string, cb: (e: SCProgress) => void): void
  load(url: string, options?: Record<string, unknown>): void
  play(): void
  pause(): void
  toggle(): void
  seekTo(ms: number): void
  setVolume(volume: number): void
  getCurrentSound(cb: (sound: SCSound | null) => void): void
  getSounds(cb: (sounds: SCSound[]) => void): void
  getCurrentSoundIndex(cb: (index: number) => void): void
  getPosition(cb: (ms: number) => void): void
  getVolume(cb: (volume: number) => void): void
}

export interface SCStatic {
  Widget: {
    (iframe: HTMLIFrameElement): SCWidget
    Events: Record<'READY' | 'PLAY' | 'PAUSE' | 'FINISH' | 'PLAY_PROGRESS', string>
  }
}

declare global {
  interface Window {
    SC?: SCStatic
  }
}

let loading: Promise<SCStatic> | null = null

export function loadWidgetApi(): Promise<SCStatic> {
  if (window.SC) return Promise.resolve(window.SC)
  if (!loading) {
    loading = new Promise<SCStatic>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://w.soundcloud.com/player/api.js'
      script.onload = () =>
        window.SC ? resolve(window.SC) : reject(new Error('SoundCloud-API nicht verfügbar'))
      script.onerror = () => {
        loading = null
        reject(new Error('SoundCloud-API konnte nicht geladen werden (Internetverbindung?)'))
      }
      document.head.appendChild(script)
    })
  }
  return loading
}
