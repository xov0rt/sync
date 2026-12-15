import type { LucideIcon } from 'lucide-react'
import Slider from './Slider'

/** Überschrift einer Einstellungs-Box mit Icon und Hinweis. */
export function Head({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <div>
      <h2 className="set-h">
        <Icon size={16} strokeWidth={1.75} />
        {title}
      </h2>
      <p className="set-hint">{hint}</p>
    </div>
  )
}

export function Switch({ on, label, onToggle, disabled }: { on: boolean; label: string; onToggle: () => void; disabled?: boolean }) {
  return <button className="switch" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onToggle} />
}

export function SliderRow(props: { label: string; value: number; max: number; display: string; onChange: (v: number) => void }) {
  return (
    <div className="set-slider">
      <span className="set-slider-label">{props.label}</span>
      <Slider label={props.label} value={props.value} max={props.max} onChange={props.onChange} />
      <span className="set-val">{props.display}</span>
    </div>
  )
}
