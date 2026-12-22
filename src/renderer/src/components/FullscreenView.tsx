import { memo, useEffect, useState, type CSSProperties } from 'react'
import { Minimize, Music } from 'lucide-react'
import { useT } from '../lib/i18n'

interface Props {
  title?: string
  artist?: string
  artwork?: string
  showBackdrop: boolean
  onExit: () => void
}

function largerArtwork(url: string): string {
  return /^https:\/\/[a-z0-9-]+\.sndcdn\.com\//i.test(url)
    ? url.replace(/-(?:large|t\d+x\d+)(?=\.[a-z]+(?:[?#]|$))/i, '-original')
    : url
}

function getCoverColor(image: HTMLImageElement): string | undefined {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 20
  const context = canvas.getContext('2d')
  if (!context) return
  context.drawImage(image, 0, 0, 20, 20)
  const { data } = context.getImageData(0, 0, 20, 20)
  const sum = [0, 0, 0]
  let weight = 0
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, alpha] = data.subarray(i, i + 4)
    if (alpha < 200 || Math.max(r, g, b) < 28) continue
    const vividness = 1 + (Math.max(r, g, b) - Math.min(r, g, b)) / 65
    sum[0] += r * vividness
    sum[1] += g * vividness
    sum[2] += b * vividness
    weight += vividness
  }
  if (weight) return sum.map((channel) => Math.round(channel / weight)).join(' ')
}

export default memo(function FullscreenView({ title, artist, artwork, showBackdrop, onExit }: Props) {
  const t = useT()
  const [failedArtwork, setFailedArtwork] = useState<string>()
  const [coverColor, setCoverColor] = useState<{ source: string; rgb: string }>()
  const source = artwork && failedArtwork !== artwork ? largerArtwork(artwork) : artwork

  useEffect(() => {
    if (!source) return
    const sample = new Image()
    sample.crossOrigin = 'anonymous'
    sample.onload = () => {
      try {
        const rgb = getCoverColor(sample)
        if (rgb) setCoverColor({ source, rgb })
      } catch {
        // Hosts that disallow canvas reads fall back to the current theme.
      }
    }
    sample.src = source
    return () => { sample.onload = null }
  }, [source])

  const style = coverColor && coverColor.source === source
    ? { '--cover-glow-rgb': coverColor.rgb } as CSSProperties
    : undefined
  return (
    <main className="fullscreen-view" style={style} aria-label={t('listeningView')}>
      {source && showBackdrop && (
        <div className="fullscreen-backdrop" aria-hidden="true">
          <img src={source} alt="" />
        </div>
      )}
      <button className="icon-btn fullscreen-exit" onClick={onExit}
        aria-label={t('exitFullscreen')} title={t('exitFullscreen') + ' (Esc)'}>
        <Minimize size={20} />
      </button>
      <div className="fullscreen-track">
        <div className="fullscreen-art">
          {source ? <img src={source} alt="" onError={() => { if (source !== artwork) setFailedArtwork(artwork) }} /> : <Music size="28%" strokeWidth={1.4} />}
        </div>
        <h1 title={title}>{title || t('nothingPlaying')}</h1>
        {artist && <p title={artist}>{artist}</p>}
      </div>
    </main>
  )
})
