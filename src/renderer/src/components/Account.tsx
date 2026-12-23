import { invoke } from '@tauri-apps/api/core'
import { useEffect, useRef } from 'react'
import { accountPanel, type Snapshot } from '../../../../docs/app/account.js'
import type { Language } from '../types'
import type { useLibrary } from '../hooks/useLibrary'
import '../../../../docs/app/account.css'

type Library = ReturnType<typeof useLibrary>

export default function Account({ library, lang }: {library: Library; lang: Language}) {
  const panel = useRef<HTMLDivElement>(null)
  const latest = useRef(library)
  latest.current = library
  useEffect(() => {
    const read = (): Snapshot => {
      const {playlists, likedUrls} = latest.current
      const likes = new Set(likedUrls)
      const shared = playlists.filter(p => !p.sourceUrl || !/secret_token|\/s-[^/]+(?:\?|$)/i.test(p.sourceUrl))
      const tracks = shared.flatMap(p => p.tracks.map(({url,title,artist}) =>
        ({url,title,artist,favorite:likes.has(url)})))
      const urls = new Set(tracks.map(t => t.url))
      for (const url of likes) {
        if (!urls.has(url)) tracks.push({url,title:'',artist:'',favorite:true})
      }
      return {version:1,tracks,lists:shared.map(p => ({id:p.id,name:p.name,urls:p.tracks.map(t => t.url)}))}
    }
    accountPanel(panel.current!,lang,read,cloud => latest.current.mergeCloud(cloud),
      challenge => invoke<string>('discord_login', { challenge }))
  },[lang])
  return <section className="set-card"><div ref={panel} /></section>
}
