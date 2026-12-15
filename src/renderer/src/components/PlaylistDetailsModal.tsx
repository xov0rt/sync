import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Music, X } from 'lucide-react'
import { useT } from '../lib/i18n'
import { fileToCover } from '../lib/background'
import { pickImageFile } from '../lib/pickImage'
import type { Playlist } from '../types'

interface Props {
  playlist: Playlist
  onSave: (patch: Pick<Playlist, 'name' | 'description' | 'cover'>) => void
  onClose: () => void
}

/** Details einer Playlist bearbeiten: Name, Cover, Beschreibung. */
export default function PlaylistDetailsModal({ playlist, onSave, onClose }: Props) {
  const t = useT()
  const [name, setName] = useState(playlist.name)
  const [description, setDescription] = useState(playlist.description ?? '')
  const [cover, setCover] = useState<string | undefined>(playlist.cover)
  const [failed, setFailed] = useState(false)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const choose = async (): Promise<void> => {
    const file = await pickImageFile()
    if (!file) return
    try {
      setCover(await fileToCover(file))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  const save = (): void => {
    onSave({ name: name.trim() || playlist.name, description: description.trim(), cover })
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <button className="modal-x" onClick={onClose} title={t('close')} aria-label={t('close')}>
          <X size={18} strokeWidth={1.75} />
        </button>
        <h2 id="details-title">{t('detailsTitle')}</h2>

        <div className="field">
          <label htmlFor="pl-name">{t('fieldName')}</label>
          <input id="pl-name" type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </div>

        <div className="field">
          <label htmlFor="pl-desc">{t('fieldDescription')}</label>
          <textarea
            id="pl-desc"
            rows={3}
            value={description}
            placeholder={t('descriptionPlaceholder')}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
          />
        </div>

        <div className="field">
          <label>{t('fieldCover')}</label>
          <div className="cover-edit">
            <div className="cover-edit-prev" style={cover ? { backgroundImage: `url("${cover}")` } : undefined}>
              {!cover && <Music size={26} strokeWidth={1.5} />}
            </div>
            <div className="bg-actions">
              <button className="modal-ok" onClick={() => void choose()}>
                <ImageIcon size={15} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 8 }} />
                {t('chooseImage')}
              </button>
              {cover && (
                <button className="ghost-btn" onClick={() => setCover(undefined)}>
                  {t('removeImage')}
                </button>
              )}
            </div>
          </div>
          <p className="set-hint" style={{ margin: '10px 0 0' }}>
            {failed ? t('bgFailed') : t('coverHint')}
          </p>
        </div>

        <div className="modal-foot">
          <button className="ghost-btn" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="modal-ok" onClick={save}>
            {t('save')}
          </button>
        </div>
      </div>
    </div>
  )
}
