import { useState } from 'react'
import ModalOverlay from './ModalOverlay'
import GrowingTextarea from './GrowingTextarea'
import PerformanceDetails from './PerformanceDetails'
import { songGuestNames, uniqueGuestNames } from '../lib/setlistRows'

const MONO = "'DM Mono', monospace"
const scrim = { position: 'fixed', inset: 0, zIndex: 5000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(5,5,12,0.5)' }
const card = { width: '100%', maxWidth: 480, maxHeight: '85dvh', overflowY: 'auto', boxSizing: 'border-box', background: '#13131f', border: '1px solid #2a2750', borderRadius: '18px 18px 0 0', padding: '12px 16px calc(16px + env(safe-area-inset-bottom))', color: '#e2e0ff' }
const field = { width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 10, color: '#e2e0ff', padding: '10px 12px', fontSize: 16, fontFamily: "'DM Sans', sans-serif" }
const heading = { fontSize: 10, color: 'var(--text-muted)', fontFamily: MONO, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '14px 0 6px' }
const chip = on => ({ minHeight: 44, padding: '0 14px', borderRadius: 99, border: `1px solid ${on ? '#a78bfa' : '#2e2e50'}`, background: on ? '#2a1f48' : 'none', color: on ? '#f4efff' : '#c4c2f0', fontSize: 13, cursor: 'pointer' })
const step = { width: 44, height: 44, background: 'none', border: 0, color: '#a78bfa', fontSize: 20, cursor: 'pointer' }

// * One song at a time: the note first, the common marks as one tap, the rest under "More".
// * Typed text is merged into every change, so nothing is lost by tapping elsewhere.
export default function SongSheet({ song, position, cried, onCried, guestOptions = [], artists = [], showKnown = false, onChange, onPrev, onNext, onMove, canUp, canDown, onMoment, onRemove, onClose }) {
  const row = typeof song === 'string' ? { name: song } : song
  const [note, setNote] = useState(row.info || '')
  const [cover, setCover] = useState(typeof row.cover === 'string' ? row.cover : '')
  const [open, setOpen] = useState({ guest: songGuestNames(row).length > 0, cover: !!row.cover })
  const [added, setAdded] = useState('')

  const typed = (base = row) => {
    const next = { ...base }
    if (note.trim()) next.info = note.trim()
    else delete next.info
    if (cover.trim()) next.cover = cover.trim()
    else if (typeof next.cover === 'string') delete next.cover
    return next
  }
  const changed = () => JSON.stringify(typed()) !== JSON.stringify(row)
  const commit = () => { if (changed()) onChange(typed()) }
  const leave = go => () => { commit(); go() }
  const toggle = key => {
    const next = typed()
    if (next[key]) delete next[key]
    else next[key] = true
    onChange(next)
  }
  const know = value => {
    const next = typed()
    if (next.known === value) delete next.known
    else next.known = value
    onChange(next)
  }
  const guests = songGuestNames(row)
  const toggleGuest = name => {
    const rest = guests.filter(g => g.toLowerCase() !== name.toLowerCase())
    const next = typed()
    next.guests = rest.length === guests.length ? [...guests, name] : rest
    delete next.feat
    onChange(next)
  }
  const matches = cover.trim() ? artists.filter(a => String(a).toLowerCase().includes(cover.trim().toLowerCase()) && a !== cover).slice(0, 4) : []

  return (
    <ModalOverlay label={`Edit ${row.name}`} onDismiss={leave(onClose)} style={scrim}>
      <div style={card} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button type="button" aria-label="Previous song" disabled={!onPrev} onClick={onPrev && leave(onPrev)} style={{ ...step, opacity: onPrev ? 1 : 0.25 }}>‹</button>
          <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
            <h2 data-initial-focus="" tabIndex={-1} style={{ margin: 0, fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>{row.name}</h2>
            <div style={{ fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>{position}</div>
          </div>
          <button type="button" aria-label="Next song" disabled={!onNext} onClick={onNext && leave(onNext)} style={{ ...step, opacity: onNext ? 1 : 0.25 }}>›</button>
        </div>

        <GrowingTextarea aria-label="Note" rows={3} value={note} placeholder="Note: switched lyrics, acoustic version…" onChange={e => setNote(e.target.value)} onBlur={commit} style={{ ...field, marginTop: 10 }} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {onCried && <button type="button" aria-pressed={cried} onClick={() => { commit(); onCried(!cried) }} style={chip(cried)}>💧 Cried</button>}
          <button type="button" aria-pressed={!!row.varies} onClick={() => toggle('varies')} style={chip(!!row.varies)}>🔀 Surprise</button>
          <button type="button" aria-expanded={open.guest} onClick={() => setOpen(o => ({ ...o, guest: !o.guest }))} style={chip(guests.length > 0)}>🎤 Guest</button>
          <button type="button" aria-expanded={open.cover} onClick={() => setOpen(o => ({ ...o, cover: !o.cover }))} style={chip(!!(row.cover || cover))}>↺ Cover</button>
        </div>

        {open.guest && <>
          <div style={heading}>Guest on this song</div>
          {uniqueGuestNames([...guestOptions, ...guests]).length
            ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{uniqueGuestNames([...guestOptions, ...guests]).map(name => {
              const on = guests.some(g => g.toLowerCase() === name.toLowerCase())
              return <button key={name} type="button" aria-pressed={on} onClick={() => toggleGuest(name)} style={chip(on)}>{name}</button>
            })}</div>
            : <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Add a guest in the Who step to pick them here.</div>}
        </>}

        {open.cover && <>
          <div style={heading}>Cover of</div>
          <input aria-label="Original artist" value={cover} placeholder="Original artist" onChange={e => setCover(e.target.value)} onBlur={commit} style={field} />
          {matches.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{matches.map(name => <button key={name} type="button" onMouseDown={e => e.preventDefault()} onClick={() => setCover(name)} style={chip(false)}>{name}</button>)}</div>}
        </>}

        <div style={heading}>Add after this song</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['Ment', 'Encore', 'VCR'].map(label => <button key={label} type="button" onClick={() => { onMoment(typed(), label); setAdded(label) }} style={chip(false)}>+ {label}</button>)}
        </div>
        {added && <div role="status" style={{ fontSize: 12, color: '#34d399', marginTop: 6 }}>{added} added after this song.</div>}

        <details style={{ marginTop: 10 }} open={row.type === 'medley' || undefined}>
          <summary style={{ minHeight: 40, display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 13, color: 'var(--accent)' }}>More</summary>
          <PerformanceDetails song={typed()} onChange={onChange} />
          {showKnown && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <button type="button" aria-pressed={row.known === true} onClick={() => know(true)} style={chip(row.known === true)}>✓ Knew it already</button>
            <button type="button" aria-pressed={row.known === false} onClick={() => know(false)} style={chip(row.known === false)}>✨ Discovered live</button>
          </div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <button type="button" disabled={!canUp} onClick={() => onMove(typed(), -1)} style={{ ...chip(false), opacity: canUp ? 1 : 0.3 }}>↑ Move up</button>
            <button type="button" disabled={!canDown} onClick={() => onMove(typed(), 1)} style={{ ...chip(false), opacity: canDown ? 1 : 0.3 }}>↓ Move down</button>
            <button type="button" onClick={onRemove} style={{ ...chip(false), color: '#fda4af' }}>Remove song</button>
          </div>
        </details>

        <button type="button" onClick={leave(onClose)} style={{ width: '100%', minHeight: 48, marginTop: 14, border: 0, borderRadius: 12, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Done</button>
      </div>
    </ModalOverlay>
  )
}
