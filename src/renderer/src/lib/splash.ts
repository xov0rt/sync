import { invoke } from '@tauri-apps/api/core'

let pending: Promise<void> | null = null

/** Meldet der App, dass die Oberfläche bereit ist und der Start enden kann. */
export function hideSplash(): Promise<void> {
  if (!pending) pending = invoke<void>('finish_loading').catch(() => undefined)
  return pending
}
