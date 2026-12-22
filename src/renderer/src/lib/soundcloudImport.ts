import { loadWidgetApi } from './soundcloud'
import type { SCSound } from './soundcloud'
import { hiRes } from './util'
import { SC_LINK, soundCloudWidgetTarget } from './links'
import type { Track } from '../types'

function playableTrackUrl(sound: SCSound): string | undefined {
  const permalink = sound.permalink_url
  if (!permalink || !SC_LINK.test(permalink)) return undefined
  if (!sound.secret_token || !/^s-[A-Za-z0-9]+$/.test(sound.secret_token)) return permalink
  const url = new URL(permalink)
  if (!url.searchParams.has('secret_token') && !/[/]s-[A-Za-z0-9]+[/]?$/.test(url.pathname)) {
    url.pathname = url.pathname.endsWith('/') ? url.pathname + sound.secret_token : url.pathname + '/' + sound.secret_token
  }
  return url.href
}

export interface ImportProgress {
  loaded: number
  total: number
}

/** SoundCloud liefert anfangs teils nur die ersten fünf Titel mit Metadaten. */
export async function fetchSoundCloudSet(url: string, onProgress: (progress: ImportProgress) => void, timeoutMs = 25000): Promise<{ tracks: Track[]; total: number }> {
  const widgetTarget = soundCloudWidgetTarget(url)
  const SC = await loadWidgetApi()
  return new Promise<{ tracks: Track[]; total: number }>((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.style.cssText =
      'position:fixed;left:0;top:0;width:300px;height:166px;opacity:0;pointer-events:none;z-index:-1;border:0'
    frame.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(widgetTarget)}&auto_play=false&single_active=false&hide_related=true&visual=false`
    document.body.appendChild(frame)

    const widget = SC.Widget(frame)
    const tracks: Track[] = []
    let finished = false
    let loaded = 0
    let timer: number
    let retry: number
    let requested = -1
    let probed = false

    const finish = (error?: Error): void => {
      if (finished) return
      finished = true
      window.clearTimeout(timer)
      window.clearTimeout(retry)
      frame.remove()
      if (error) reject(error)
      else resolve({ tracks: tracks.filter(Boolean), total: tracks.length })
    }
    const resetTimeout = (): void => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (loaded) finish()
        else finish(new Error('SoundCloud playlist did not load'))
      }, timeoutMs)
    }

    // Bereits geladene Titel behalten, auch wenn das Widget ältere Metadaten wieder verwirft.
    const collect = (sounds: SCSound[]): void => {
      if (finished) return
      if (!sounds?.length) {
        window.clearTimeout(retry)
        retry = window.setTimeout(() => widget.getSounds(collect), 400)
        return
      }
      tracks.length = Math.max(tracks.length, sounds.length)
      sounds.forEach((s, index) => {
        const trackUrl = s && playableTrackUrl(s)
        if (!trackUrl || tracks[index]) return
        loaded++
        tracks[index] = {
          url: trackUrl,
          title: s.title,
          artist: s.user?.username ?? '',
          thumb: hiRes(s.artwork_url ?? s.user?.avatar_url ?? '')
        }
      })
      onProgress({ loaded, total: tracks.length })
      const missing = tracks.findIndex((track) => !track)
      if (missing === -1 && (tracks.length !== 5 || probed)) return finish()
      // Bei einer reinen Vorschau auch das Ende der Vorschau anfragen.
      const index = missing === -1 ? tracks.length - 1 : missing
      if (index === requested) {
        // Manche Widgets ergänzen zunächst nur den aktuell ausgewählten Titel.
        widget.getCurrentSoundIndex((current) => {
          if (finished) return
          if (current !== index) {
            retry = window.setTimeout(() => widget.getSounds(collect), 350)
            return
          }
          widget.getCurrentSound((sound) => {
            if (finished) return
            if (sound?.permalink_url) {
              sounds[index] = sound
              collect(sounds)
            } else {
              retry = window.setTimeout(() => widget.getSounds(collect), 350)
            }
          })
        })
        return
      }
      requested = index
      probed = true
      resetTimeout()
      widget.load(widgetTarget, {
        start_track: index,
        auto_play: false,
        single_active: false,
        hide_related: true,
        visual: false,
        callback: () => { if (!finished) widget.getSounds(collect) }
      })
    }

    resetTimeout()
    const ready = (): void => {
      if (finished || requested !== -1) return
      widget.getSounds(collect)
    }
    widget.bind(SC.Widget.Events.READY, ready)
  })
}
