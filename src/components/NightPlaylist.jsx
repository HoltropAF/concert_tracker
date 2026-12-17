import { useState } from 'react'
import Dialog from './Dialog'
import { nightTracks, createNightPlaylist } from '../lib/nightPlaylist'

// * The confirm step before anything is made on Spotify: what goes in, what is left out, then
// * "Create private playlist". Nothing is sent until that button is tapped.
const MONO = "'DM Mono', monospace"
export default function NightPlaylist({ performers, name, description, connected, getToken, onClose }) {
  const [includeSupport, setIncludeSupport] = useState(true)
  const [state, setState] = useState({ step: 'ask' })
  const hasSupport = performers.some(p => p.role !== 'headliner' && p.songs.length > 0)
  const { uris, missing } = nightTracks(performers, { includeSupport })
  const create = async () => {
    setState({ step: 'working' })
    try {
      const token = await getToken()
      if (!token) throw new Error('Spotify signed you out. Connect again in You > Links.')
      const out = await createNightPlaylist({ token, name, description, uris })
      setState({ step: 'done', ...out })
    } catch (e) { setState({ step: 'failed', message: e.message || 'Spotify could not make the playlist.', url: e.url }) }
  }
  const text = { fontSize: 12.5, lineHeight: 1.55, color: '#c4c2f0', margin: '8px 0' }
  const main = { display: 'block', width: '100%', boxSizing: 'border-box', minHeight: 48, marginTop: 10, borderRadius: 10, border: 0, background: '#1DB954', color: '#08160d', fontFamily: MONO, fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'center', lineHeight: '48px', textDecoration: 'none' }
  return (
    <Dialog title="Spotify playlist" onClose={onClose}>
      {!connected ? <p style={text}>Connect Spotify first in You &gt; Links. Then you can turn this night into a private playlist.</p>
        : state.step === 'done' ? <>
          <p style={text}>Made a private playlist with {state.added} {state.added === 1 ? 'song' : 'songs'}.</p>
          {state.url && <a href={state.url} target="_blank" rel="noopener noreferrer" style={main}>Open in Spotify and play</a>}
        </>
        : <>
          <p style={text}><b>{name}</b><br />{uris.length} {uris.length === 1 ? 'song' : 'songs'} in the order of the night. The playlist is private.</p>
          {hasSupport && <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontSize: 13 }}><input type="checkbox" checked={includeSupport} onChange={e => setIncludeSupport(e.target.checked)} /> Include the support acts</label>}
          {missing.length > 0 && <details style={{ fontSize: 12, color: '#fbbf24' }}>
            <summary style={{ minHeight: 40, cursor: 'pointer' }}>{missing.length} not linked to Spotify, left out</summary>
            <div style={{ maxHeight: 140, overflowY: 'auto', color: '#9491b8', fontFamily: MONO, fontSize: 11, lineHeight: 1.7 }}>{missing.map((m, i) => <div key={i}>{m.name}{hasSupport ? ` · ${m.performer}` : ''}</div>)}</div>
          </details>}
          {state.step === 'failed' && <p role="alert" style={{ ...text, color: '#fda4af' }}>{state.message}{state.url && <> <a href={state.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>Open the playlist</a></>}</p>}
          <button type="button" style={{ ...main, lineHeight: 'normal', opacity: uris.length && state.step !== 'working' ? 1 : 0.5 }} disabled={!uris.length || state.step === 'working'} onClick={create}>{state.step === 'working' ? 'Making it…' : 'Create private playlist'}</button>
          {!uris.length && <p style={text}>Link songs to Spotify first (Edit the setlist, or Library &gt; Songs).</p>}
        </>}
    </Dialog>
  )
}
