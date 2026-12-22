import { useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { useT } from '../lib/i18n'
import { platform, SC_LINK } from '../lib/links'

interface Props {
  /** Importiert die Playlist. Wirft bei Fehlern. Bei Erfolg schließt der Aufrufer das Fenster. */
  onImport: (url: string) => Promise<void>
  progress: string | null
  onClose: () => void
}

/** Eine SoundCloud-Playlist (Set) per Link als neue Playlist importieren. */
export default function ImportPlaylistModal({ onImport, onClose, progress }: Props) {
  const t = useT()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !busy) closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy])

  const submit = async (): Promise<void> => {
    const link = url.trim()
    if (!SC_LINK.test(link)) {
      const name = platform(link)
      setError(name && name !== 'SoundCloud' ? t('unsupportedSource', { name }) : t('badLink'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await onImport(link)
    } catch {
      setError(t('importFailed'))
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <button className="modal-x" onClick={onClose} disabled={busy} title={t('close')} aria-label={t('close')}>
          <X size={18} strokeWidth={1.75} />
        </button>
        <h2 id="import-title">{t('importTitle')}</h2>
        <p className="set-hint" style={{ margin: '0 0 6px' }}>
          {t('importHint')}
        </p>
        <div className="field">
          <input
            type="text"
            autoFocus
            value={url}
            placeholder={t('importPlaceholder')}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' && !busy) void submit()
            }}
          />
        </div>
        {busy && progress && <p className="set-hint" role="status">{progress}</p>}
        {error && <p className="set-hint err">{error}</p>}
        <div className="modal-foot">
          <button className="ghost-btn" onClick={onClose} disabled={busy}>
            {t('cancel')}
          </button>
          <button className="modal-ok" onClick={() => void submit()} disabled={busy}>
            <Download size={15} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8 }} />
            {busy ? t('importing') : t('importButton')}
          </button>
        </div>
      </div>
    </div>
  )
}
