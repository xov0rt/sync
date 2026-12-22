import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { ChangelogEntry } from '../lib/changelog'
import { useLang, useT } from '../lib/i18n'
import { CONTACT_URL, openUrl } from '../lib/links'

const LOCALES = { de: 'de-DE', en: 'en-US', zh: 'zh-CN', ru: 'ru-RU', fr: 'fr-FR' } as const

interface Props {
  entry: ChangelogEntry
  onClose: () => void
}

/** Pop-up mit den Neuerungen: dunkelt den Player ab, schließt mit X, Esc, Klick daneben oder Button. */
export default function ChangelogModal({ entry, onClose }: Props) {
  const t = useT()
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal changelog" role="dialog" aria-modal="true" aria-labelledby="changelog-title">
        <button ref={closeRef} className="modal-x" onClick={onClose} title={t('close')} aria-label={t('close')}>
          <X size={18} strokeWidth={1.75} />
        </button>

        <ChangelogContent entry={entry} />

        <div className="modal-foot">
          <button className="modal-ok" onClick={onClose}>
            {t('gotIt')}
          </button>
        </div>
      </div>
    </div>
  )
}

export function ChangelogContent({ entry, inline = false }: { entry: ChangelogEntry; inline?: boolean }) {
  const t = useT()
  const lang = useLang()
  const date = new Date(entry.date).toLocaleDateString(LOCALES[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  return (
    <>
      <div className="cl-kicker">
        <span className="blink-dot" />
        {t('whatsNew')}
      </div>
      <h2 id={inline ? undefined : 'changelog-title'}>{entry.title[lang] ?? entry.title.en}</h2>
      <div className="cl-version">
        <span className="version-badge small">{entry.version}</span>
        <span className="cl-date">{date}</span>
      </div>

      <ul className="cl-list" role="list">
        {(entry.items[lang] ?? entry.items.en).map((text) => (
          <li key={text}>
            <span className="cl-marker" aria-hidden="true">-</span>
            <span>
              {text.split(/\*\*(.+?)\*\*/).map((part, index) =>
                index % 2 === 1 ? <strong key={index}>{part}</strong> : part
              )}
            </span>
          </li>
        ))}
      </ul>

      <p className="cl-feedback">
        {t('feedbackNote')}{' '}
        <button className="link" onClick={() => openUrl(CONTACT_URL)}>
          @vampyrska
        </button>
      </p>
    </>
  )
}
