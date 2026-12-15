import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useT } from '../lib/i18n'

interface Usage {
  cpu: number
  memoryMb: number
  processes: number
}

/** Saubere Anzeige von CPU und RAM der App (inklusive der Webview-Prozesse). */
export default function ResourceMonitor() {
  const t = useT()
  const [usage, setUsage] = useState<Usage | null>(null)

  useEffect(() => {
    let alive = true
    const tick = (): void => {
      invoke<Usage>('resource_usage')
        .then((u) => {
          if (alive) setUsage(u)
        })
        .catch(() => undefined)
    }
    tick()
    const id = window.setInterval(tick, 2000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [])

  const cpu = usage?.cpu ?? 0
  const ram = usage?.memoryMb ?? 0

  return (
    <div className="res">
      <div className="res-tile">
        <div className="res-label">{t('cpu')}</div>
        <div className="res-num">
          {usage ? cpu.toFixed(1) : '–'}
          <small>%</small>
        </div>
        <div className="res-bar">
          <i style={{ width: `${Math.min(100, cpu)}%` }} />
        </div>
      </div>
      <div className="res-tile">
        <div className="res-label">{t('ram')}</div>
        <div className="res-num">
          {usage ? Math.round(ram) : '–'}
          <small> MB</small>
        </div>
        <div className="res-bar">
          <i style={{ width: `${Math.min(100, (ram / 1500) * 100)}%` }} />
        </div>
      </div>
      <div className="res-meta">{usage ? t('processes', { n: usage.processes }) : ''}</div>
    </div>
  )
}
