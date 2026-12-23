import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'

export interface MenuItem {
  id: string
  label: string
  icon: LucideIcon
  onClick: () => void
  dividerBefore?: boolean
  danger?: boolean
  disabled?: boolean
}

interface Props {
  x: number
  y: number
  items: MenuItem[]
  onClose: () => void
}

/** Rechtsklick-Menü im Theme-Design. Schließt per Klick daneben, Esc oder Fensterwechsel. */
export default function ContextMenu({ x, y, items, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // Im sichtbaren Bereich halten
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8))
    })
  }, [x, y, items])

  useEffect(() => {
    const down = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeRef.current()
    }
    const close = (): void => closeRef.current()
    window.addEventListener('mousedown', down, true)
    window.addEventListener('keydown', key)
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
    return () => {
      window.removeEventListener('mousedown', down, true)
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', close)
      window.removeEventListener('blur', close)
    }
  }, [])

  return (
    <div ref={ref} className="ctx" role="menu" style={{ left: pos.x, top: pos.y }} onContextMenu={(e) => e.preventDefault()}>
      {items.map((item) => (
        <Fragment key={item.id}>
        {item.dividerBefore && <hr className="ctx-divider" role="separator" />}
        <button
          role="menuitem"
          className={`ctx-item${item.danger ? ' danger' : ''}`}
          disabled={item.disabled}
          onClick={() => {
            onClose()
            item.onClick()
          }}
        >
          <item.icon size={16} strokeWidth={1.75} />
          <span>{item.label}</span>
        </button>
        </Fragment>
      ))}
    </div>
  )
}
