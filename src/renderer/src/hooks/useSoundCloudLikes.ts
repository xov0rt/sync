import { useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import type { Track } from '../types'
import { normalizeLikesProfile, parsePublicLikes } from '../lib/soundcloudLikes'

const storageKey = 'sync.soundcloud.likes.profile'
function savedProfile(): string {
  try { return normalizeLikesProfile(localStorage.getItem(storageKey) ?? '') ?? '' } catch { return '' }
}

export function useSoundCloudLikes() {
  const [profile,setProfile] = useState(savedProfile)
  const [tracks,setTracks] = useState<Track[]>([])
  const [total,setTotal] = useState<number | null>(null)
  const [busy,setBusy] = useState(false)
  const inFlight = useRef(false)
  const [error,setError] = useState<'invalid' | 'unavailable' | null>(null)

  async function refresh(input: string) {
    if (inFlight.current) return
    const handle = normalizeLikesProfile(input)
    if (!handle) { setError('invalid'); return }
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      const html = await invoke<string>('soundcloud_public_likes',{ handle })
      const result = parsePublicLikes(html)
      setTracks(result.tracks)
      setTotal(result.total)
      setProfile(handle)
      try { localStorage.setItem(storageKey,handle) } catch {}
    } catch { setError('unavailable') }
    finally { inFlight.current = false; setBusy(false) }
  }
  return {profile,tracks,total,busy,error,refresh}
}
