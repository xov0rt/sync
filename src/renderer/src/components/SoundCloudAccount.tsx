import { useEffect } from 'react'
import { Cloud } from 'lucide-react'
import type { useConnectedLikes } from '../hooks/useConnectedLikes'

export default function SoundCloudAccount({ de, account }: { de:boolean; account: ReturnType<typeof useConnectedLikes> }) {

  const connected = account.page?.connected ? account.page : null

  useEffect(() => {
    if (account.signedIn && !account.page) void account.inspect()
  }, [account.signedIn])

  return (
    <section className="set-card cloud-account-card" aria-labelledby="cloud-account-title">
      <h2 id="cloud-account-title">SoundCloud</h2>
      {!account.signedIn ? (
        <p className="set-hint">{de ? 'Melde dich bei sync an, um SoundCloud zu verbinden.' : 'Sign in to sync to connect SoundCloud.'}</p>
      ) : (
        <>
          {connected && <p className="set-hint">{de ? 'Verbunden als' : 'Connected as'} <strong>{connected.name}</strong></p>}
          <button type="button" className="cloud-login" disabled={account.busy} onClick={() => void account.connect()}>
            <Cloud size={18} aria-hidden="true"/>
            {connected ? (de ? 'SoundCloud-Konto wechseln' : 'Switch SoundCloud account') : (de ? 'Mit SoundCloud verbinden' : 'Connect SoundCloud')}
          </button>
          {connected && <button type="button" className="cloud-likes-source" disabled={account.busy} onClick={() => void account.disconnect()}>
            {de ? 'Verbindung trennen' : 'Disconnect'}
          </button>}
          {account.busy && <p className="set-hint" role="status">{de ? 'Wird geladen…' : 'Loading…'}</p>}
          {account.error && <p className="set-hint err" role="status">{account.error === '503'
            ? (de ? 'Die SoundCloud-Anbindung ist noch nicht verfügbar.' : 'The SoundCloud connection is unavailable.')
            : (de ? 'Die Verbindung konnte nicht aktualisiert werden.' : 'Could not update the connection.')}</p>}
        </>
      )}
    </section>
  )
}
