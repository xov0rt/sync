import { useEffect } from 'react'

interface ScrollState {
  position: number
  target: number
  raf: number | null
  last: number
}

/** Findet das nächste Element, das in Scrollrichtung noch scrollen kann. */
function scrollParent(start: EventTarget | null, deltaY: number): HTMLElement | null {
  let el = start instanceof Element ? start : null
  while (el && el !== document.documentElement) {
    if (!(el instanceof HTMLElement)) {
      el = el.parentElement
      continue
    }
    const overflowY = getComputedStyle(el).overflowY
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      const atTop = el.scrollTop <= 0
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
      if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) return el
    }
    el = el.parentElement
  }
  return null
}

/**
 * Smooth Scrolling wie bei Discord-Clients von Drittanbietern: Das Mausrad bewegt nicht mehr
 * ruckartig, sondern gleitet mit Nachlauf zum Ziel. Die Berechnung hängt an der Zeit, nicht an
 * der Bildzahl, und wirkt daher auf Monitoren mit hoher Hz-Zahl besonders weich.
 */
export function useSmoothScroll(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    const states = new Map<HTMLElement, ScrollState>()
    const TIME_CONSTANT = 85 // ms: kleiner = direkter, größer = weicher

    const step = (el: HTMLElement, st: ScrollState): void => {
      const now = performance.now()
      const dt = Math.min(64, now - st.last)
      st.last = now
      // WebView2 rundet scrollTop. Bruchteile bis zum Ziel unabhängig weiterführen.
      const diff = st.target - st.position
      if (!el.isConnected || Math.abs(diff) < 0.4 || Math.abs(el.scrollTop - st.position) > 2) {
        if (el.isConnected && Math.abs(el.scrollTop - st.position) <= 2) el.scrollTop = st.target
        states.delete(el)
        st.raf = null
        return
      }
      st.position += diff * (1 - Math.exp(-dt / TIME_CONSTANT))
      el.scrollTop = st.position
      st.raf = requestAnimationFrame(() => step(el, st))
    }

    const onWheel = (e: WheelEvent): void => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const el = scrollParent(e.target, e.deltaY)
      if (!el) return
      let delta = e.deltaY
      if (e.deltaMode === 1) delta *= 40 // Zeilen
      else if (e.deltaMode === 2) delta *= el.clientHeight // Seiten
      e.preventDefault()
      let st = states.get(el)
      if (!st) {
        st = { position: el.scrollTop, target: el.scrollTop, raf: null, last: performance.now() }
        states.set(el, st)
      }
      const max = el.scrollHeight - el.clientHeight
      st.target = Math.max(0, Math.min(max, st.target + delta))
      if (st.raf === null) {
        st.last = performance.now()
        st.raf = requestAnimationFrame(() => step(el, st as ScrollState))
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('wheel', onWheel)
      states.forEach((st) => {
        if (st.raf !== null) cancelAnimationFrame(st.raf)
      })
      states.clear()
    }
  }, [enabled])
}
