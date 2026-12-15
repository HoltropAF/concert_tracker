import { useState } from 'react'
import { canPlay, buzz, setFunPref } from '../lib/funPrefs'
import { isSeasonActive, readPreview } from '../lib/seasons'
import { markSeen, readSeen, onceKey } from '../lib/seasonalTriggers'
import { parseBirthday } from '../lib/birthday'
import { fun, emitFun } from '../lib/funBus'
import { SEASON_LINES } from '../lib/funCopy'

// * Easter: a small egg waits at the bottom of Settings. Tapping it is the whole game.
// * It only exists in the Easter window, with Seasonal touches on, and is found once a year.
export function EasterEgg() {
  const [found, setFound] = useState(() => !!readSeen(globalThis.localStorage, 'device')[onceKey('egg')])
  if (!canPlay('seasonal') || !isSeasonActive('easter', new Date(), readPreview())) return null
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

// * Optional birthday for the profile: day and month are enough, the year is optional.
// * It is saved with the other settings (so it follows your account, backups and
// * "Delete all data"), and used for one small surprise on the day.
export function BirthdayField({ value, onChange }) {
  const b = parseBirthday(value)
  const [draft, setDraft] = useState({ day: b ? String(b.day) : '', month: b ? String(b.month) : '', year: b?.year ? String(b.year) : '' })
  const update = patch => {
    const next = { ...draft, ...patch }
    setDraft(next)
    onChange(next.day && next.month ? parseBirthday({ day: next.day, month: next.month, year: next.year }) : null)
  }
  const invalid = draft.day && draft.month && !parseBirthday({ day: draft.day, month: draft.month })
  return (
    <div style={{ padding: '10px 4px 12px', borderTop: '1px solid #1a1a24' }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#e2e0ff' }}>Birthday</div>
      <div style={{ fontSize: 11, lineHeight: 1.45, color: '#9491b8', margin: '2px 0 8px' }}>Optional. Day and month are enough. Used only for a small surprise on the day; it is saved with your settings.</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <select aria-label="Birthday day" value={draft.day} onChange={e => update({ day: e.target.value })} style={{ ...field, width: 72 }}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
        </select>
        <select aria-label="Birthday month" value={draft.month} onChange={e => update({ month: e.target.value })} style={{ ...field, flex: '1 1 110px' }}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <input aria-label="Birthday year (optional)" inputMode="numeric" placeholder="Year (optional)" value={draft.year} onChange={e => update({ year: e.target.value.replace(/\D/g, '').slice(0, 4) })} style={{ ...field, flex: '1 1 100px' }} />
        {(draft.day || draft.month || draft.year) && <button type="button" onClick={() => { setDraft({ day: '', month: '', year: '' }); onChange(null) }} style={{ ...field, background: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>Clear</button>}
      </div>
      {invalid && <div role="alert" style={{ fontSize: 11, color: '#f472b6', marginTop: 6 }}>That day does not exist in that month.</div>}
    </div>
  )
}
