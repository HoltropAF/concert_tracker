import { startSpotifyAuth } from '../lib/spotify'

// * Spotify ends a login six months after you connect. Say so where it bites, with the way back.
export default function SpotifyReconnect({ clientId }) {
  return (
    <div role="alert" style={{ padding: '12px', marginBottom: 10, borderRadius: 10, border: '1px solid #6b5a1f', background: '#241f0d', color: '#fde68a', fontSize: 13, lineHeight: 1.5 }}>
      Your Spotify login expired. This happens every 6 months; your linked songs are still there.
      {clientId
        ? <button type="button" onClick={() => startSpotifyAuth(clientId)} style={{ display: 'block', width: '100%', minHeight: 44, marginTop: 10, border: 0, borderRadius: 9, background: '#1DB954', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Reconnect Spotify</button>
        : <span> Connect again in Settings &gt; Links.</span>}
    </div>
  )
}
