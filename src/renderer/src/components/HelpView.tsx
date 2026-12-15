import { Fragment } from 'react'
import { Mail } from 'lucide-react'
import { useT } from '../lib/i18n'
import { APP_VERSION } from '../lib/changelog'
import { CONTACT_URL, openUrl } from '../lib/links'

/** Text, dessen Buchstaben nacheinander einblenden. Wörter bleiben beim Umbruch zusammen. */
function Letters({ text, start, step }: { text: string; start: number; step: number }) {
  let n = start
  return (
    <>
      {text.split(' ').map((word, wi, words) => (
        <Fragment key={wi}>
          <span className="w">
            {Array.from(word).map((ch, ci) => (
              <span key={ci} className="ch" style={{ animationDelay: `${n++ * step}ms` }}>
                {ch}
              </span>
            ))}
          </span>
          {wi < words.length - 1 ? ' ' : ''}
        </Fragment>
      ))}
    </>
  )
}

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
  const total = texts.reduce((sum, s) => sum + s.length, 0)
  const step = Math.min(14, Math.max(2, 2600 / total)) // Insgesamt etwa 2,6 Sekunden
  const starts: number[] = []
  texts.reduce((acc, s) => {
    starts.push(acc)
    return acc + s.length
  }, 0)

  return (
    <div className="main-scroll help">
      <section className="help-card">
        <h1 className="help-headline">
          <Letters text={texts[0]} start={starts[0]} step={step} />
        </h1>
        <p>
          <Letters text={texts[1]} start={starts[1]} step={step} />
        </p>
        <p>
          <Letters text={texts[2]} start={starts[2]} step={step} />
        </p>
        <p>
          <Letters text={texts[3]} start={starts[3]} step={step} />
        </p>

        <div className="help-meta">
          <div className="help-row">
            <span className="k">{t('helpVersionLabel')}</span>
            <span className="version-badge">{APP_VERSION}</span>
          </div>
          <div className="help-row">
            <span className="k">{t('helpStatusLabel')}</span>
            <span>
              <Letters text={texts[4]} start={starts[4]} step={step} />
            </span>
          </div>
          <div className="help-row">
            <span className="k">{t('helpNoteLabel')}</span>
            <span>
              <Letters text={texts[5]} start={starts[5]} step={step} />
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
