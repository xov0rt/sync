import type { CSSProperties } from 'react'

const petals = Array.from({ length: 18 }, (_, i) => ({
  left: ((i * 37 + 13) % 97) + '%',
  '--petal-size': (5 + (i * 3) % 8) + 'px',
  '--petal-wind': (21 + (i * 31) % 87) + 'px',
  '--petal-time': (10 + (i * 7) % 12) + 's',
  '--petal-delay': -(i * 1.37 + 1) + 's'
} as CSSProperties))

export default function SakuraPetals() {
  return (
    <div className="sakura-petals" aria-hidden="true">
      {petals.map((style, i) => <span key={i} style={style} />)}
    </div>
  )
}
