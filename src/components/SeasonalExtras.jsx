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

// * The ticket buddy above the credits: a happy stub that wiggles when tapped. It keeps still with
// * Reduce Motion, and screen readers skip it.
const TICKET_CSS = `
@keyframes st-wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-9deg)}50%{transform:rotate(7deg)}75%{transform:rotate(-4deg)}}
.st-ticket[data-on]{animation:st-wiggle .6s ease-in-out}
:root[data-motion="reduced"] .st-ticket[data-on]{animation:none}
@media (prefers-reduced-motion:reduce){.st-ticket[data-on]{animation:none}}
`
export function TicketFriend() {
  const [on, setOn] = useState(false)
  return (
    <span aria-hidden="true" onClick={() => { setOn(true); buzz('tap') }} style={{ display: 'inline-block', cursor: 'pointer', padding: 4 }}>
      <style>{TICKET_CSS}</style>
      <svg className="st-ticket" data-on={on ? '' : undefined} onAnimationEnd={() => setOn(false)} width="56" height="42" viewBox="0 14 80 52" focusable="false">
        <path fill="var(--accent)" d="M6 20h68v13a7 7 0 0 0 0 14v13H6V47a7 7 0 0 0 0-14z" />
        <g fill="#15101a"><circle cx="26" cy="36" r="2.8" /><circle cx="42" cy="36" r="2.8" /></g>
        <g fill="none" stroke="#15101a" strokeWidth="2.6" strokeLinecap="round"><path d="M29 42q5 5 10 0" /><path d="M56 24v5M56 34v5M56 44v5M56 54v3" /></g>
      </svg>
    </span>
  )
}
