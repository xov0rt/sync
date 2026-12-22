import { memo } from 'react'
import { Minimize, Music } from 'lucide-react'
import { useT } from '../lib/i18n'

interface Props {
  title?: string
  artist?: string
  artwork?: string
  showBackdrop: boolean
  onExit: () => void
}

export default memo(function FullscreenView({ title, artist, artwork, showBackdrop, onExit }: Props) {
  const t = useT()
  return (
    <main className="fullscreen-view" aria-label={t('listeningView')}>
      {artwork && showBackdrop && (
        <div className="fullscreen-backdrop" aria-hidden="true">
          <img src={artwork} alt="" />
        </div>
      )}
      <button className="icon-btn fullscreen-exit" onClick={onExit}
        aria-label={t('exitFullscreen')} title={t('exitFullscreen') + ' (Esc)'}>
        <Minimize size={20} />
      </button>
      <div className="fullscreen-track">
        <div className="fullscreen-art">
          {artwork ? <img src={artwork} alt="" /> : <Music size="28%" strokeWidth={1.4} />}
        </div>
        <h1 title={title}>{title || t('nothingPlaying')}</h1>
        {artist && <p title={artist}>{artist}</p>}
      </div>
    </main>
  )
})
