import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { currentProfile, soundCloudConnection } from '../../../../docs/app/account.js'
import type { Track } from '../types'

type Page = { connected:false } | {
  connected:true; name:string; profileUrl:string; tracks:Track[]; cursor:string | null
}

function randomIdentifier(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}

export function useConnectedLikes() {
  const [page,setPage] = useState<Page | null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState<string | null>(null)
  const pending = useRef(false)
  const [signedIn,setSignedIn] = useState(() => Boolean(currentProfile()))

  useEffect(() => {
    const update = () => {
      const connected = Boolean(currentProfile())
      setSignedIn(connected)
      if (!connected) {
        setPage(null)
        setError(null)
      }
    }
    window.addEventListener('sync-profile',update)
    update()
    return () => window.removeEventListener('sync-profile',update)
  }, [])

  async function run(task: () => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError(null)
    try { await task() }
    catch (error) { setError(error instanceof Error ? error.message : 'unavailable') }
    finally { pending.current = false; setBusy(false) }
  }

  async function pull(cursor?: string) {
    const next = await soundCloudConnection({action:'likes',cursor}) as Page
    setPage(previous => {
      if (!cursor || !next.connected || !previous?.connected) return next
      const tracks = new Map(previous.tracks.map(track => [track.url,track]))
      for (const track of next.tracks) tracks.set(track.url,track)
      return {...next,tracks:[...tracks.values()],cursor:next.cursor === cursor ? null : next.cursor}
    })
  }

  return {
    signedIn,page: signedIn ? page : null,busy,error,
    inspect: () => run(async () => setPage(await soundCloudConnection({action:'status'}) as Page)),
    refresh: (cursor?: string) => run(() => pull(cursor)),
    connect: () => run(async () => {
      const verifier = randomIdentifier()
      const state = randomIdentifier()
      const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
      const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
        .replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
      const authorization = await soundCloudConnection({action:'begin',challenge,state}) as {url:string}
      const code = await invoke<string>('soundcloud_login',{url:authorization.url,state})
      await soundCloudConnection({action:'connect',code,verifier})
      setPage(await soundCloudConnection({action:'status'}) as Page)
    }),
    disconnect: () => run(async () => {
      await soundCloudConnection({action:'disconnect'})
      setPage({connected:false})
    })
  }
}
