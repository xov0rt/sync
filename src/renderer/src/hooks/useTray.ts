import { useEffect, useRef } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { defaultWindowIcon } from '@tauri-apps/api/app'
import { Menu } from '@tauri-apps/api/menu'
import { TrayIcon } from '@tauri-apps/api/tray'
import { getCurrentWindow } from '@tauri-apps/api/window'

const TRAY_ID = 'sync-tray'

export interface TrayLabels {
  show: string
  playPause: string
  next: string
  prev: string
  quit: string
}

export interface TrayActions {
  toggle: () => void
  next: () => void
  prev: () => void
}

/** Holt das Hauptfenster aus dem Tray bzw. der Taskleiste nach vorn. */
export async function showMainWindow(): Promise<void> {
  const win = getCurrentWindow()
  await win.show()
  await win.unminimize()
  await win.setFocus()
}

/** System-Tray-Symbol mit Menü. Linksklick öffnet das Fenster, Rechtsklick das Menü. */
export function useTray(labels: TrayLabels, actions: TrayActions, tooltip: string): void {
  const actionsRef = useRef(actions)
  actionsRef.current = actions
  const tooltipRef = useRef(tooltip)
  tooltipRef.current = tooltip

  // Symbol anlegen und das Menü bei Sprachwechsel neu setzen
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const menu = await Menu.new({
          items: [
            { id: 'show', text: labels.show, action: () => void showMainWindow() },
            { id: 'toggle', text: labels.playPause, action: () => actionsRef.current.toggle() },
            { id: 'next', text: labels.next, action: () => actionsRef.current.next() },
            { id: 'prev', text: labels.prev, action: () => actionsRef.current.prev() },
            { item: 'Separator' },
            { id: 'quit', text: labels.quit, action: () => void invoke('quit_app') }
          ]
        })
        if (cancelled) return
        const existing = await TrayIcon.getById(TRAY_ID)
        if (existing) {
          await existing.setMenu(menu)
          return
        }
        const icon = await defaultWindowIcon()
        await TrayIcon.new({
          id: TRAY_ID,
          icon: icon ?? undefined,
          tooltip: tooltipRef.current,
          menu,
          menuOnLeftClick: false,
          action: (e) => {
            if (e.type === 'Click' && e.button === 'Left' && e.buttonState === 'Up') void showMainWindow()
          }
        })
      } catch (err) {
        console.error('Tray:', err)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [labels.show, labels.playPause, labels.next, labels.prev, labels.quit])

  // Tooltip zeigt den laufenden Titel
  useEffect(() => {
    void TrayIcon.getById(TRAY_ID)
      .then((tray) => tray?.setTooltip(tooltip))
      .catch(() => undefined)
  }, [tooltip])
}
