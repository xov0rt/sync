import { Maximize2, Music2, Pause, Pin, Play, SkipBack, SkipForward } from 'lucide-react'
import type { Now } from '../hooks/usePlayer'

export default function MiniPlayer({ track, playing, pinned, onToggle, onPrev, onNext, onExpand, onPin }: {
  track: Now | null
  playing: boolean
  pinned: boolean
  onToggle: () => void
  onPrev: () => void
  onNext: () => void
  onExpand: () => void
  onPin: () => void
}) {
  return (
    <div className="mini-player">
      <div className="mini-heading" data-tauri-drag-region>
        <span data-tauri-drag-region>sync</span>
        <button type="button" title="Always on top" aria-label="Always on top" aria-pressed={pinned} onClick={onPin}><Pin size={16}/></button>
        <button type="button" title="Expand sync" aria-label="Expand sync" onClick={onExpand}><Maximize2 size={16}/></button>
      </div>
      <div className="mini-body">
        {track?.art ? <img src={track.art} alt=""/> : <Music2 size={28}/>}
        <div className="mini-track"><strong>{track?.title || 'sync'}</strong><small>{track?.artist}</small></div>
      </div>
      <div className="mini-controls">
        <button type="button" aria-label="Previous track" onClick={onPrev}><SkipBack size={18}/></button>
        <button className="mini-play" type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={onToggle}>{playing ? <Pause size={18}/> : <Play size={18}/>}</button>
        <button type="button" aria-label="Next track" onClick={onNext}><SkipForward size={18}/></button>
      </div>
    </div>
  )
}
