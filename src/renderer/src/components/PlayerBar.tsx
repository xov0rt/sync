import { useRef, useState, type MouseEvent } from 'react'
import {
  ListMusic,
  Maximize,
  PictureInPicture2,
  Minimize,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle, Sparkles,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX
} from 'lucide-react'
import Slider from './Slider'
import { fmt } from '../lib/util'
import { useT } from '../lib/i18n'
import { openUrl } from '../lib/links'
import type { Now } from '../hooks/usePlayer'
import type { RepeatMode } from '../types'

interface Props {
  now: Now | null
  fullscreen: boolean
  snowDrifts: boolean
  onToggleMini: () => void
  onToggleFullscreen: () => void
  playing: boolean
  position: number
  duration: number
  volume: number
  shuffle: 'off' | 'random' | 'smart'
  repeat: RepeatMode
  onToggle: () => void
  onPrev: () => void
  queueCount: number
  onShowQueue: () => void
  onNext: () => void
  onSeek: (ms: number) => void
  onShuffle: () => void
  onRepeat: () => void
  onVolume: (v: number) => void
  /** Rechtsklick auf das Cover */
  onCoverContext: (e: MouseEvent<HTMLElement>) => void
}

export default function PlayerBar(p: Props) {
  const t = useT()
  const [drag, setDrag] = useState<number | null>(null)
  const lastVolume = useRef(80)

  const seekValue = drag ?? (p.duration > 0 ? Math.round((p.position / p.duration) * 1000) : 0)
  const shownTime = drag !== null ? (drag / 1000) * p.duration : p.position
  const VolIcon = p.volume === 0 ? VolumeX : p.volume < 50 ? Volume1 : Volume2
  const RepIcon = p.repeat === 'one' ? Repeat1 : Repeat

  const mute = (): void => {
    if (p.volume > 0) {
      lastVolume.current = p.volume
      p.onVolume(0)
    } else {
      p.onVolume(lastVolume.current || 80)
    }
  }

  return (
    <footer className={p.snowDrifts ? "panel playerbar playerbar-snow" : "panel playerbar"}>
      <div className="np">
        <button
          className="np-cover-btn"
          disabled={!p.now?.url}
          onClick={() => openUrl(p.now?.url)}
          onContextMenu={p.onCoverContext}
          title={p.now?.url ? t('openSong') : undefined}
        >
          {p.now?.art ? (
            <img className="np-img" src={p.now.art} alt="" />
          ) : (
            <div className="np-ph">
              <Music size={22} strokeWidth={1.75} />
            </div>
          )}
        </button>
        <div className="np-text">
          {p.now ? (
            <>
              <button className="t-link np-title" onClick={() => openUrl(p.now?.url)}>
                {p.now.title}
              </button>
              <button className="t-link np-artist" onClick={() => openUrl(p.now?.url)}>
                {p.now.artist || 'SoundCloud'}
              </button>
            </>
          ) : (
            <>
              <div className="np-title">{t('nothingPlaying')}</div>
              <div className="np-artist">{t('pickTrack')}</div>
            </>
          )}
        </div>
      </div>

      <div className="mid">
        <div className="btns">
          <button className={`ctl${p.shuffle !== 'off' ? ' on' : ''}`} onClick={p.onShuffle} title={p.shuffle === 'off' ? t('shuffle') : p.shuffle === 'random' ? t('shuffle') + ' → ' + t('smartShuffle') : t('smartShuffle')} aria-pressed={p.shuffle !== 'off'}>
            <Shuffle size={19} strokeWidth={1.75} />
            {p.shuffle === 'smart' && <Sparkles className="shuffle-spark" size={12} fill="currentColor" />}
          </button>
          <button className="ctl prev" onClick={p.onPrev} title={t('previous')} aria-label={t('previous')}>
            <SkipBack size={21} strokeWidth={1.75} fill="currentColor" />
          </button>
          <button className="pp" onClick={p.onToggle} title={p.playing ? t('pause') : t('play')} aria-label={p.playing ? t('pause') : t('play')}>
            {p.playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button className="ctl next" onClick={p.onNext} title={t('next')} aria-label={t('next')}>
            <SkipForward size={21} strokeWidth={1.75} fill="currentColor" />
          </button>
          <button className={`ctl${p.repeat !== 'off' ? ' on' : ''}`} onClick={p.onRepeat} title={t('repeat')} aria-pressed={p.repeat !== 'off'}>
            <RepIcon size={19} strokeWidth={1.75} />
          </button>
        </div>
        <div className="seekrow">
          <span className="time">{fmt(shownTime)}</span>
          <Slider
            className="seek"
            label={t('seekLabel')}
            value={seekValue}
            max={1000}
            onChange={setDrag}
            onCommit={(v) => {
              if (p.duration > 0) p.onSeek((v / 1000) * p.duration)
              setDrag(null)
            }}
          />
          <span className="time">{fmt(p.duration)}</span>
        </div>
      </div>

      <div className="vol">
        <button className={p.queueCount ? "ctl on" : "ctl"} onClick={p.onShowQueue} title={t('playQueue')} aria-label={t('playQueue')}>
          <ListMusic size={19} />
        </button>
        <button className="ctl" onClick={mute} title={p.volume === 0 ? t('unmute') : t('mute')} aria-label={t('mute')}>
          <VolIcon size={20} strokeWidth={1.75} />
        </button>
        <Slider className="vol-slider" label={t('volume')} value={p.volume} max={100} onChange={p.onVolume} />
        {!p.fullscreen && <button className="ctl" type="button" onClick={p.onToggleMini} title="Mini-player" aria-label="Mini-player">
          <PictureInPicture2 size={18} />
        </button>}
        <button className="ctl" onClick={p.onToggleFullscreen} aria-pressed={p.fullscreen}
          title={t(p.fullscreen ? 'exitFullscreen' : 'listeningView') + ' (F11)'}
          aria-label={t(p.fullscreen ? 'exitFullscreen' : 'listeningView')}>
          {p.fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>
      </div>
    </footer>
  )
}
