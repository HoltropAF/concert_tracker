import { useEffect, useState } from 'react'
import { tearState, readTorn, markTorn } from '../lib/ticketStub'
import { canPlay, buzz } from '../lib/funPrefs'
import { localDay } from '../hooks/useMilestones'

// * A concert drawn as a ticket. It is only a picture: nothing on it can be tapped or
// * turned over, and screen readers skip it because the same facts are on the page.
// * The first time a show attended in the last week is opened, the stub tears off once
// * (skipped with Reduce Motion or when Animations are off).
export default function TicketStub({ concert, scope = 'guest', dateText, place }) {
  const [tearing, setTearing] = useState(false)
  const attended = tearState({ ...concert }, localDay(), new Set()) !== 'none'

  useEffect(() => {
    const state = tearState(concert, localDay(), readTorn(globalThis.localStorage, scope))
    if (state === 'none') return undefined
    markTorn(globalThis.localStorage, scope, concert.id)
    if (state === 'silent' || !canPlay('animations')) return undefined
    setTearing(true); buzz('delete')
    const t = setTimeout(() => setTearing(false), 1400)
    return () => clearTimeout(t)
  }, [concert.id, concert.date, concert.wishlist, scope])

  return (
    <div aria-hidden="true" style={{ display: 'flex', margin: '0 0 14px', minHeight: 92, background: '#17172a', border: '1px solid #2e2e50', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ flex: 1, minWidth: 0, padding: '10px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 4 }}>
        <span style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent)', fontFamily: "'DM Mono', monospace" }}>{concert.type === 'festival' ? 'Festival pass' : 'Admit one'}</span>
        <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: '#e2e0ff', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{concert.artist}</span>
        <span style={{ fontSize: 11, color: '#9491b8', fontFamily: "'DM Mono', monospace", lineHeight: 1.4, overflowWrap: 'anywhere' }}>{dateText}{place ? ` · ${place}` : ''}</span>
      </div>
      <div style={{ width: 0, borderLeft: '2px dashed #3a3466', margin: '8px 0' }} />
      <div className={tearing ? 'stub-tear' : undefined} style={{ width: 60, flexShrink: 0, display: 'grid', placeItems: 'center', textAlign: 'center', color: attended ? '#34d399' : 'var(--accent)', fontSize: 10, fontFamily: "'DM Mono', monospace", padding: 4, transformOrigin: 'left center' }}>
        {attended ? <span>✓<br />seen</span> : <span>soon</span>}
      </div>
    </div>
  )
}
