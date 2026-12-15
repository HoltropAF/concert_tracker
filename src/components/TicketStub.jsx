import { useEffect, useState } from 'react'
import { tearState, readTorn, markTorn, ticketBack } from '../lib/ticketStub'
import { canPlay, buzz } from '../lib/funPrefs'
import { localDay } from '../hooks/useMilestones'

// * A concert as a ticket. Tap to flip it over (the back lists the setlist, company,
// * rating and note). When a show has just become attended, the stub tears off once.
// * With Reduce Motion the flip is an instant swap and the tear is skipped.
export default function TicketStub({ concert, scope = 'guest', ratingMax = 5, dateText, place }) {
  const [flipped, setFlipped] = useState(false)
  const [tearing, setTearing] = useState(false)
  const back = ticketBack(concert, ratingMax)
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

  const face = { position: 'absolute', inset: 0, display: 'flex', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', borderRadius: 12, background: 'linear-gradient(135deg, #1d1a36, #13131f)', border: '1px solid #3a3466', overflow: 'hidden', boxSizing: 'border-box' }
  return (
    <div style={{ margin: '0 0 14px' }}>
      <button type="button" aria-pressed={flipped} aria-label={flipped ? 'Ticket back. Tap to flip to the front.' : 'Ticket front. Tap to flip and see the details.'} onClick={() => setFlipped(f => !f)}
        style={{ display: 'block', width: '100%', minHeight: 124, padding: 0, background: 'none', border: 0, cursor: 'pointer', perspective: 900, textAlign: 'left', position: 'relative' }}>
        <span className="ticket-card" data-flipped={flipped} style={{ display: 'block', position: 'relative', width: '100%', height: 124, transformStyle: 'preserve-3d' }}>
          <span aria-hidden={flipped} style={face}>
            <span style={{ flex: 1, minWidth: 0, padding: '12px 12px 10px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--accent)', fontFamily: "'DM Mono', monospace" }}>{concert.type === 'festival' ? 'Festival pass' : 'Admit one'}</span>
              <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, color: '#e2e0ff', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{concert.artist}</span>
              <span style={{ fontSize: 11, color: '#9491b8', fontFamily: "'DM Mono', monospace", lineHeight: 1.4, overflowWrap: 'anywhere' }}>{dateText}{place ? ` · ${place}` : ''}</span>
            </span>
            <span aria-hidden="true" style={{ width: 0, borderLeft: '2px dashed #3a3466', margin: '10px 0' }} />
            <span className={tearing ? 'stub-tear' : undefined} style={{ width: 62, flexShrink: 0, display: 'grid', placeItems: 'center', textAlign: 'center', color: attended ? '#34d399' : 'var(--accent)', fontSize: 10, fontFamily: "'DM Mono', monospace", padding: 4, transformOrigin: 'left center' }}>
              {attended ? <span>✓<br />seen</span> : <span>soon</span>}
            </span>
          </span>
          <span aria-hidden={!flipped} style={{ ...face, transform: 'rotateY(180deg)', flexDirection: 'column', padding: '10px 14px', gap: 3, justifyContent: 'center' }}>
            {back.length === 0
              ? <span style={{ fontSize: 12, color: '#9491b8' }}>Nothing on the back yet. Add a setlist, friends, a rating or a note to this show.</span>
              : back.map(l => (
                <span key={l.label} style={{ fontSize: 11.5, color: '#c4c2f0', lineHeight: 1.4, overflowWrap: 'anywhere' }}><span style={{ color: 'var(--accent)', fontFamily: "'DM Mono', monospace" }}>{l.label}</span> {l.value}</span>
              ))}
          </span>
        </span>
      </button>
    </div>
  )
}
