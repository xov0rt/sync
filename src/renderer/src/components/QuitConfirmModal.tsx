import { useEffect, useRef } from 'react'
import { useT } from '../lib/i18n'

interface Props {
  onConfirm: () => void
  onCancel: () => void
}

/** Rückfrage beim Klick auf X: Sync komplett beenden oder nicht. */
export default function QuitConfirmModal({ onConfirm, onCancel }: Props) {
  const t = useT()
  const cancelBtn = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel

  useEffect(() => {
    cancelBtn.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') cancelRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div className="modal quit" role="alertdialog" aria-modal="true" aria-labelledby="quit-title">
        <h2 id="quit-title">{t('quitTitle')}</h2>
        <p className="quit-text">{t('quitText')}</p>
        <div className="modal-foot">
          <button ref={cancelBtn} className="ghost-btn" onClick={onCancel}>
            {t('quitCancel')}
          </button>
          <button className="modal-ok" onClick={onConfirm}>
            {t('quitConfirm')}
          </button>
        </div>
      </div>
    </div>
  )
}
