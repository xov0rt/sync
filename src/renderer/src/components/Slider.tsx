import { useRef, type CSSProperties } from 'react'

interface Props {
  value: number
  max: number
  label: string
  onChange: (value: number) => void
  /** Wird aufgerufen, wenn das Ziehen endet (Maus loslassen oder Taste loslassen). */
  onCommit?: (value: number) => void
  className?: string
}

export default function Slider({ value, max, label, onChange, onCommit, className = '' }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0

  const commit = (): void => {
    if (ref.current) onCommit?.(Number(ref.current.value))
  }

  const onPointerDown = (): void => {
    const up = (): void => {
      window.removeEventListener('pointerup', up)
      commit()
    }
    window.addEventListener('pointerup', up)
  }

  return (
    <input
      ref={ref}
      type="range"
      className={`slider ${className}`}
      min={0}
      max={max}
      step={1}
      value={value}
      aria-label={label}
      style={{ '--p': `${pct}%` } as CSSProperties}
      onChange={(e) => onChange(Number(e.target.value))}
      onPointerDown={onPointerDown}
      onKeyUp={commit}
    />
  )
}
