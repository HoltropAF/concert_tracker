import ModalOverlay from './ModalOverlay'
import { SEASONS, SEASON_INFO, seasonStatus, windowText, setPreviewSeason } from '../lib/seasons'
import { canPlay, setFunPref } from '../lib/funPrefs'
import { useFunPrefs } from '../hooks/useFunPrefs'
import { parseBirthday } from '../lib/birthday'
import { emitFun, fun } from '../lib/funBus'
import { SEASON_LINES } from '../lib/funCopy'

const PREVIEW = {
  snow: () => {}, newyear: () => emitFun('fireworks'), valentine: () => emitFun('hearts'), halloween: () => emitFun('bat'),
  summer: () => emitFun('wristbands'), kingsday: () => emitFun('toast', { message: SEASON_LINES.kingsday }),
  sinterklaas: () => emitFun('toast', { message: SEASON_LINES.sinterklaas }),
  easter: () => emitFun('toast', { message: 'The egg hides at the bottom of You > Profile. Tap it when you find it.' }),
  birthday: () => fun.confetti({ count: 100 }),
}
const DAY = 86400000
const dayWord = n => (n === 1 ? '1 day' : `${n} days`)

// * Next birthday as the same kind of status the seasons have.
function birthdayStatus(birthday, now = new Date()) {
  const b = parseBirthday(birthday)
  if (!b) return null
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let next = new Date(now.getFullYear(), b.month - 1, b.day)
  if (next < today) next = new Date(now.getFullYear() + 1, b.month - 1, b.day)
  const days = Math.round((next - today) / DAY)
  return { active: days === 0, from: next, to: next, startsIn: days, endsIn: days === 0 ? 0 : null }
}

function Row({ id, icon, label, status, note, muted, previewOk, onToggle, onPreview }) {
  return (
    <li style={{ listStyle: 'none', padding: '10px 0', borderBottom: '1px solid #26233d', display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span aria-hidden="true" style={{ fontSize: 24, width: 32, textAlign: 'center' }}>{icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div id={`season-${id}`} style={{ fontWeight: 700, color: '#e2e0ff', fontSize: 14 }}>{label}</div>
          <div style={{ fontSize: 12, color: '#9491b8', lineHeight: 1.4 }}>{note}</div>
        </div>
        <button type="button" role="switch" aria-checked={!muted} aria-labelledby={`season-${id}`} onClick={onToggle} style={{ width: 52, height: 44, flexShrink: 0, background: 'none', border: 0, padding: 0, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <span aria-hidden="true" style={{ width: 38, height: 22, borderRadius: 99, background: !muted ? 'var(--accent)' : '#2a2940', position: 'relative', display: 'block' }}>
            <span style={{ width: 18, height: 18, borderRadius: 99, background: '#fff', position: 'absolute', top: 2, left: 2, transform: !muted ? 'translateX(16px)' : 'none' }} />
          </span>
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 42, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: status.active ? '#2f9e6f' : '#26233d', color: status.active ? '#06281c' : '#c4c2f0' }}>
          {status.active ? 'ACTIVE NOW' : status.noDate ? 'Not set' : status.startsIn === 0 ? 'Today' : `Next in ${dayWord(status.startsIn)}`}
        </span>
        <button type="button" onClick={onPreview} disabled={!previewOk} style={{ minHeight: 44, padding: '0 12px', background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: previewOk ? 'var(--accent)' : '#6b6a8f', cursor: previewOk ? 'pointer' : 'default', fontSize: 13 }}>Preview</button>
      </div>
    </li>
  )
}

// * Every seasonal touch with its dates, whether it is on now, when it starts next, its own
// * switch and a preview; one master switch on top. Switches apply at once on this device.
export default function SeasonsSheet({ onClose, birthday }) {
  const { prefs } = useFunPrefs()
  const now = new Date()
  const master = prefs.seasonal
  const previewOk = canPlay('seasonal')
  const muted = prefs.mutedSeasons
  const toggle = id => setFunPref('mutedSeasons', muted.includes(id) ? muted.filter(x => x !== id) : [...muted, id])
  const preview = id => { onClose(); setTimeout(() => { setPreviewSeason(id); PREVIEW[id]?.() }, 300) }
  const rows = SEASONS.map(s => ({ id: s.id, ...SEASON_INFO[s.id], status: seasonStatus(s, now), note: null }))
  rows.forEach(r => { r.note = windowText(r.status) + (r.status.active ? (r.status.endsIn === 0 ? ' · ends today' : ` · ends in ${dayWord(r.status.endsIn)}`) : '') })
  const bs = birthdayStatus(birthday, now)
  if (bs) rows.push({ id: 'birthday', icon: '🎂', label: 'Birthday', status: bs, note: `Your birthday: ${windowText(bs)}` })
  else rows.push({ id: 'birthday', icon: '🎂', label: 'Birthday', status: { active: false, startsIn: 0, noDate: true }, note: 'Not set. Add it in You > Profile.' })
  rows.sort((a, b) => (b.status.active ? 1 : 0) - (a.status.active ? 1 : 0) || (a.status.noDate ? 1 : 0) - (b.status.noDate ? 1 : 0) || a.status.startsIn - b.status.startsIn)
  return (
    <ModalOverlay label="Seasonal touches" onDismiss={onClose} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', background: '#000000b0' }}>
      <div style={{ width: '100%', boxSizing: 'border-box', maxHeight: '88vh', overflowY: 'auto', background: '#17172a', borderRadius: '18px 18px 0 0', padding: '16px 18px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 data-initial-focus="" tabIndex={-1} style={{ flex: 1, margin: 0, fontFamily: "'Syne', sans-serif", fontSize: 20, color: '#e2e0ff' }}>Seasonal touches</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, background: 'none', border: 0, color: '#9491b8', fontSize: 26, cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #26233d' }}>
          <div style={{ flex: 1 }}>
            <div id="season-master" style={{ fontWeight: 700, color: '#e2e0ff', fontSize: 14 }}>All seasonal touches</div>
            <div style={{ fontSize: 12, color: '#9491b8', lineHeight: 1.4 }}>{master ? 'On. Nothing plays while Reduce Motion is on.' : 'Off. Nothing seasonal will play.'}</div>
          </div>
          <button type="button" role="switch" aria-checked={master} aria-labelledby="season-master" onClick={() => setFunPref('seasonal', !master)} style={{ width: 52, height: 44, background: 'none', border: 0, padding: 0, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
            <span aria-hidden="true" style={{ width: 38, height: 22, borderRadius: 99, background: master ? 'var(--accent)' : '#2a2940', position: 'relative', display: 'block' }}>
              <span style={{ width: 18, height: 18, borderRadius: 99, background: '#fff', position: 'absolute', top: 2, left: 2, transform: master ? 'translateX(16px)' : 'none' }} />
            </span>
          </button>
        </div>
        {!previewOk && <p role="note" style={{ margin: '8px 0 0', fontSize: 12, color: '#e0a35f', lineHeight: 1.45 }}>Previews are off because seasonal touches are switched off or Reduce Motion is on.</p>}
        <ul style={{ margin: 0, padding: 0 }}>
          {rows.map(r => <Row key={r.id} id={r.id} icon={r.icon} label={r.label} status={r.status} note={r.note} muted={muted.includes(r.id)} previewOk={previewOk} onToggle={() => toggle(r.id)} onPreview={() => preview(r.id)} />)}
        </ul>
        <p style={{ margin: '10px 0 0', fontSize: 11, color: '#6b6a8f' }}>These switches are saved on this device only.</p>
      </div>
    </ModalOverlay>
  )
}
