import { Mail } from 'lucide-react'
import { useT } from '../lib/i18n'
import { APP_VERSION } from '../lib/changelog'
import { CONTACT_URL, openUrl } from '../lib/links'

export default function HelpView() {
  const t = useT()
  const texts = [
    t('helpHeadline'),
    t('helpP1'),
    t('helpP2'),
    t('helpP3'),
    t('helpStatusValue'),
    t('helpNoteValue')
  ]
  return (
    <div className="main-scroll help">
      <section className="help-card">
        <h1 className="help-headline">
          {texts[0]}
        </h1>
        <p>
          {texts[1]}
        </p>
        <p>
          {texts[2]}
        </p>
        <p>
          {texts[3]}
        </p>

        <div className="help-meta">
          <div className="help-row">
            <span className="k">{t('helpVersionLabel')}</span>
            <span className="version-badge">{APP_VERSION}</span>
          </div>
          <div className="help-row">
            <span className="k">{t('helpStatusLabel')}</span>
            <span>
              {texts[4]}
            </span>
          </div>
          <div className="help-row">
            <span className="k">{t('helpNoteLabel')}</span>
            <span>
              {texts[5]}
            </span>
          </div>
          <div className="help-row">
            <span className="k">{t('helpContactLabel')}</span>
            <button className="contact-btn" onClick={() => openUrl(CONTACT_URL)}>
              <Mail size={16} strokeWidth={1.9} />
              {t('helpContactBtn')}
            </button>
          </div>
        </div>
      </section>

      <div className="embed">
        <div className="embed-bar" />
        <div className="embed-body">
          <img src="/help.gif" alt="" draggable={false} />
        </div>
      </div>
    </div>
  )
}
