import { useState } from 'react'
import { buzz, setFunPref } from '../lib/funPrefs'
import { seasonIsOn } from '../lib/seasonState'
import { markSeen, readSeen, onceKey } from '../lib/seasonalTriggers'
import { parseBirthday } from '../lib/birthday'
import Dialog from './Dialog'
import { fun, emitFun } from '../lib/funBus'
import { SEASON_LINES } from '../lib/funCopy'

// * Easter: a small egg waits at the bottom of Settings. Tapping it is the whole game.
// * It only exists in the Easter window, with Seasonal touches on, and is found once a year.
export function EasterEgg() {
  const [found, setFound] = useState(() => !!readSeen(globalThis.localStorage, 'device')[onceKey('egg')])
  if (!seasonIsOn('easter')) return null
  const tap = () => {
    if (found) { emitFun('toast', { message: SEASON_LINES.eggAgain }); return }
    markSeen(globalThis.localStorage, 'device', onceKey('egg'))
    setFound(true); setFunPref('afterglow', true); setFunPref('eggEaster', true)
    fun.confetti({ count: 90 }); buzz('celebrate')
    emitFun('toast', { message: SEASON_LINES.egg })
  }
  return (
    <button type="button" onClick={tap} aria-label="Easter egg" style={{ display: 'block', margin: '4px auto 0', minWidth: 44, minHeight: 44, background: 'none', border: 0, cursor: 'pointer', fontSize: 20, opacity: found ? 0.9 : 0.3 }}>{found ? '🐣' : '🥚'}</button>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const field = { minHeight: 44, boxSizing: 'border-box', background: 'rgba(167,139,250,0.05)', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '6px 8px', fontSize: 16, fontFamily: "'DM Sans', sans-serif", minWidth: 0 }

// Labelled dropdowns in a row, the way myrecipes lays out its birthday.
const caption = { display: 'grid', gap: 3, minWidth: 0, fontFamily: "'DM Mono', monospace", fontSize: 11, color: '#9491b8' }
const dropdown = { ...field, width: '100%', minWidth: 0, fontSize: 14 }

// * Your birthday as a line on the profile; the pen opens a small pop-up to change or remove it.
export function BirthdayCard({ value, onSave }) {
  const [open, setOpen] = useState(false)
  const b = parseBirthday(value)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 4px', borderTop: '1px solid #1a1a24' }}>
      <span aria-hidden="true" style={{ fontSize: 16 }}>🎂</span>
      <div style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: '#e2e0ff' }}>
        {b ? <>Birthday <span style={{ color: '#9491b8', fontWeight: 400 }}>· {b.day} {MONTHS[b.month - 1]}{b.year ? ` ${b.year}` : ''}</span></> : <span style={{ color: '#9491b8', fontWeight: 400 }}>Add your birthday</span>}
      </div>
      <button type="button" aria-label="Edit birthday" title="Edit birthday" onClick={() => setOpen(true)} style={{ width: 44, height: 44, flex: 'none', borderRadius: '50%', border: '1px solid #2e2e50', background: 'none', color: 'var(--accent)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3l4 4L8 20H4v-4z" /></svg>
      </button>
      {open && <BirthdayEditor value={b} onClose={() => setOpen(false)} onSave={v => { onSave(v); setOpen(false) }} />}
    </div>
  )
}

function BirthdayEditor({ value: b, onSave, onClose }) {
  const [draft, setDraft] = useState({ day: b ? String(b.day) : '', month: b ? String(b.month) : '', year: b?.year ? String(b.year) : '' })
  const update = patch => setDraft(d => ({ ...d, ...patch }))
  const parsed = draft.day && draft.month ? parseBirthday(draft) : null
  const invalid = draft.day && draft.month && !parseBirthday({ day: draft.day, month: draft.month })
  const action = { minHeight: 44, padding: '0 14px', borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }
  return (
    <Dialog title="Birthday" sub="Optional. Day and month are enough. Used only for a small surprise on the day; it is saved with your settings." onClose={onClose}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <label style={{ ...caption, flex: '1 1 70px' }}>Day
          <select aria-label="Birthday day" value={draft.day} onChange={e => update({ day: e.target.value })} style={dropdown}>
            <option value="" />
            {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label style={{ ...caption, flex: '2 1 120px' }}>Month
          <select aria-label="Birthday month" value={draft.month} onChange={e => update({ month: e.target.value })} style={dropdown}>
            <option value="" />
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </label>
        <label style={{ ...caption, flex: '1 1 90px' }}>Year (optional)
          <select aria-label="Birthday year (optional)" value={draft.year} onChange={e => update({ year: e.target.value })} style={dropdown}>
            <option value="" />
            {Array.from({ length: new Date().getFullYear() - 1899 }, (_, i) => new Date().getFullYear() - i).map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      {invalid && <div role="alert" style={{ fontSize: 11, color: '#f472b6', marginTop: 6 }}>That day does not exist in that month.</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        {b && <button type="button" style={{ ...action, color: '#fda4af' }} onClick={() => onSave(null)}>Remove</button>}
        <button type="button" disabled={!parsed} style={{ ...action, flex: 1, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700, opacity: parsed ? 1 : 0.5 }} onClick={() => onSave(parsed)}>Save</button>
      </div>
    </Dialog>
  )
}

// * A small compass with a face above the credits. Tap it and the needle wiggles; nothing moves
// * with Reduce Motion, and screen readers skip it.
const COMPASS_CSS = `
@keyframes st-needle{0%,100%{transform:rotate(0)}25%{transform:rotate(16deg)}50%{transform:rotate(-11deg)}75%{transform:rotate(5deg)}}
.st-needle{transform-box:view-box;transform-origin:32px 32px}
.st-needle[data-on]{animation:st-needle .9s ease-in-out}
:root[data-motion="reduced"] .st-needle[data-on]{animation:none}
@media (prefers-reduced-motion:reduce){.st-needle[data-on]{animation:none}}
`
export function CompassFriend() {
  const [on, setOn] = useState(false)
  return (
    <span aria-hidden="true" onClick={() => { setOn(true); buzz('tap') }} style={{ display: 'inline-block', color: 'var(--accent)', cursor: 'pointer', marginBottom: 4 }}>
      <style>{COMPASS_CSS}</style>
      <svg width="52" height="52" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <circle cx="32" cy="32" r="29" strokeDasharray="38 7" />
        <g className="st-needle" data-on={on ? '' : undefined} onAnimationEnd={() => setOn(false)}>
          <path d="M32 6l5 14h-10zM32 58l-5-14h10zM6 32l14-5v10zM58 32l-14 5V27z" fill="currentColor" stroke="none" />
        </g>
        <circle cx="32" cy="32" r="14" />
        <circle cx="27" cy="30" r="2" fill="currentColor" stroke="none" /><circle cx="37" cy="30" r="2" fill="currentColor" stroke="none" />
        <path d="M27 36q5 4 10 0" />
      </svg>
    </span>
  )
}
