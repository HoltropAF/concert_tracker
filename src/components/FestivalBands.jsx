import { useMemo, useState } from 'react'
import { BAND_PALETTES, BAND_TEXT, paletteId, FESTIVAL_TAGS, festivalGroups, compareEditions, festivalBuddies, entryFor, readExtras, setActDetail, setMemory, setTag, actKey, editionStats, artistsSeenBefore, shareCardContent, festivalDayCount, bandColour, EXTRAS_KEY } from '../lib/festivals'
import { drawFestivalCard, shareCanvas, TIER_COLOURS } from '../lib/shareImage'
import { localDay } from '../lib/showDay'

// * Stats > Festivals: one wristband per festival, and a festival page with its editions,
// * days, numbers, buddies and memories. All of it comes from the shows you already log,
// * plus a small "festival extras" object in the settings (stage, time, notes, sentences).
const MONO = "'DM Mono', monospace"
const SYNE = "'Syne', sans-serif"
const card = { background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, overflow: 'hidden', marginBottom: 10 }
const label = { fontSize: 10, fontFamily: MONO, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', margin: '0 0 8px' }
const chip = { fontSize: 11, fontFamily: MONO, color: '#c4c2f0', background: '#0f0f1a', border: '1px solid #1f1f35', borderRadius: 99, padding: '4px 10px', whiteSpace: 'nowrap' }
const ghost = { minHeight: 44, padding: '0 14px', borderRadius: 8, border: '1px solid var(--accent)', background: '#1a1a30', color: 'var(--accent)', fontFamily: MONO, fontWeight: 700, fontSize: 12, cursor: 'pointer' }
const input = { width: '100%', boxSizing: 'border-box', minHeight: 40, background: '#0c0c14', border: '1px solid #2a2750', borderRadius: 8, color: '#e2e0ff', padding: '6px 10px', fontFamily: "'DM Sans', sans-serif", fontSize: 14 }
const fmtDate = (iso, opts) => { const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts }) }
const dayDate = (edition, day) => { const d = new Date(`${edition.date.slice(0, 10)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + day - 1); return d.toISOString().slice(0, 10) }
const stars = n => n > 0 ? '★'.repeat(Math.min(5, Math.round(n))) : ''

// * The wristband. The name is never cut off: long names are a step smaller and wrap, the band grows
// * with them, and on a narrow screen or with large text the year moves under the name.
export function Band({ name, year, colour, height = 58, small = false }) {
  const long = String(name).length > 16
  const size = small ? (long ? 11 : 12) : height > 70 ? (long ? 19 : 22) : (long ? 15 : 17)
  return (
    <div data-keep-colour="" style={{ position: 'relative', minHeight: height, borderRadius: small ? 7 : 10, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', alignContent: 'center', gap: small ? '2px 8px' : '4px 10px', padding: small ? '5px 14px 5px 16px' : '10px 22px', boxSizing: 'border-box', width: '100%', backgroundColor: colour, backgroundImage: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.09) 0 2px, transparent 2px 6px)', color: BAND_TEXT, boxShadow: 'inset 6px 0 0 rgba(0,0,0,0.18), inset -6px 0 0 rgba(0,0,0,0.18)', textAlign: 'left' }}>
      <span style={{ flex: '1 1 7em', fontFamily: SYNE, fontWeight: 800, fontSize: `${size / 16}rem`, lineHeight: 1.2, minWidth: 0, overflowWrap: 'anywhere' }}>{name}</span>
      <span style={{ fontFamily: MONO, fontSize: `${(small ? 10 : 12) / 16}rem`, background: 'rgba(255,255,255,0.55)', borderRadius: 6, padding: '2px 7px', flex: 'none', marginLeft: 'auto' }}>{year}</span>
    </div>
  )
}

function Segments({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Festival" style={{ display: 'flex', gap: 3, background: '#0c0c14', border: '1px solid #1f1f35', borderRadius: 12, padding: 3, margin: '0 0 12px' }}>
      {[['days', 'Days'], ['stats', 'Stats'], ['memories', 'Memories']].map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          style={{ flex: '1 1 0', minWidth: 0, minHeight: 40, border: 0, borderRadius: 9, cursor: 'pointer', background: value === id ? '#2a2450' : 'none', color: value === id ? '#fff' : '#9491b8', fontFamily: MONO, fontSize: 12, fontWeight: value === id ? 700 : 400 }}>{text}</button>
      ))}
    </div>
  )
}

// * One tight line per act, like a setlist. Tapping it opens the note, rating and the editor.
function ActRow({ act, number, entry, editing, onToggle, onSave, stages }) {
  const k = actKey(act)
  const detail = entry.acts[k] || {}
  const [draft, setDraft] = useState(detail)
  const meta = [detail.time, detail.stage].filter(Boolean).join(' · ')
  return (
    <div style={{ borderBottom: '1px solid #1a1a24' }}>
      <button type="button" onClick={() => { setDraft(detail); onToggle() }} aria-expanded={editing}
        style={{ display: 'flex', width: '100%', gap: 8, alignItems: 'baseline', textAlign: 'left', minHeight: 36, padding: '8px 12px', background: 'none', border: 0, color: '#e2e0ff', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", fontSize: 13.5, lineHeight: 1.35 }}>
        <span aria-hidden="true" style={{ width: 18, flex: 'none', fontFamily: MONO, fontSize: 10.5, color: 'var(--text-muted)' }}>{number}</span>
        <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{act.name}{meta && <span style={{ fontFamily: MONO, fontSize: 10.5, color: 'var(--text-muted)' }}>{'  '}{meta}</span>}</span>
        {detail.note && <span aria-label="has a note" style={{ fontSize: 11, color: 'var(--text-muted)' }}>✎</span>}
        {act.highlight && <span style={{ color: '#f472b6' }} aria-label="favourite">♥</span>}
      </button>
      {editing && (
        <div style={{ padding: '0 12px 12px', display: 'grid', gap: 8 }}>
          {(Number(act.rating) > 0 || detail.note) && <div style={{ fontSize: 12.5, color: '#c4c2f0', lineHeight: 1.45 }}>
            {Number(act.rating) > 0 && <div style={{ color: 'var(--accent)' }}>{stars(Number(act.rating))}</div>}
            {detail.note}
          </div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 110px', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Time
              <input type="time" value={draft.time || ''} onChange={e => setDraft({ ...draft, time: e.target.value })} style={{ ...input, marginTop: 3 }} />
            </label>
            <label style={{ flex: '2 1 140px', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Stage
              <input list="festival-stages" value={draft.stage || ''} maxLength={40} onChange={e => setDraft({ ...draft, stage: e.target.value })} placeholder="e.g. Alpha" style={{ ...input, marginTop: 3 }} />
            </label>
          </div>
          <label style={{ fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Note
            <input value={draft.note || ''} maxLength={140} onChange={e => setDraft({ ...draft, note: e.target.value })} placeholder="One line to remember it by" style={{ ...input, marginTop: 3 }} />
          </label>
          <datalist id="festival-stages">{stages.map(s => <option key={s} value={s} />)}</datalist>
          <button type="button" style={ghost} onClick={() => { onSave(k, { stage: draft.stage || '', time: draft.time || '', note: draft.note || '' }); onToggle() }}>Save</button>
        </div>
      )}
    </div>
  )
}

function DaysTab({ edition, stats, entry, onSaveAct, onOpen }) {
  const [editing, setEditing] = useState(null)
  const stages = useMemo(() => [...new Set(Object.values(entry.acts).map(a => a.stage).filter(Boolean))].sort(), [entry])
  if (!stats.acts) return (
    <div style={{ ...card, padding: 16, fontSize: 13, color: '#c4c2f0', lineHeight: 1.6 }}>
      No acts added for this edition yet. Add the line-up to the festival and the days appear here.
      <div style={{ marginTop: 10 }}><button type="button" style={ghost} onClick={() => onOpen(edition)}>Open festival</button></div>
    </div>
  )
  return (
    <>
      {stats.perDay.filter(d => d.count > 0 || stats.days > 1).map(d => {
        const sorted = [...d.acts].sort((a, b) => (entry.acts[actKey(a)]?.time || '99:99').localeCompare(entry.acts[actKey(b)]?.time || '99:99'))
        return (
          <div key={d.day}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, margin: '6px 2px 8px' }}>
              <b style={{ fontFamily: SYNE, fontSize: 15 }}>{stats.days > 1 ? fmtDate(dayDate(edition, d.day), { weekday: 'long' }) : 'The day'}</b>
              <span style={{ fontFamily: MONO, fontSize: 10, color: 'var(--text-muted)' }}>{fmtDate(dayDate(edition, d.day), { day: 'numeric', month: 'short' })} · {d.count} {d.count === 1 ? 'act' : 'acts'}</span>
            </div>
            <div style={card}>
              {sorted.length === 0 && <div style={{ padding: 12, fontSize: 12, color: 'var(--text-muted)' }}>No acts on this day.</div>}
              {sorted.map((a, i) => <ActRow key={actKey(a)} number={i + 1} act={a} entry={entry} stages={stages} editing={editing === actKey(a)} onToggle={() => setEditing(editing === actKey(a) ? null : actKey(a))} onSave={onSaveAct} />)}
            </div>
          </div>
        )
      })}
      <button type="button" style={{ ...ghost, width: '100%' }} onClick={() => onOpen(edition)}>Open festival to edit the line-up</button>
    </>
  )
}

function Bars({ rows, max }) {
  return (
    <div style={{ display: 'grid', gap: 7 }}>
      {rows.map((r, i) => (
        <div key={`${r.label}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: MONO, fontSize: 11, color: '#c4c2f0' }}>
          <span style={{ width: 40, color: 'var(--text-muted)', flex: 'none' }}>{r.label}</span>
          <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', height: 12, borderRadius: 4, background: 'var(--accent)', width: `${Math.max(4, (r.value / (max || 1)) * 100)}%` }} /></span>
          <span style={{ width: 30, textAlign: 'right', flex: 'none' }}>{r.text ?? r.value}</span>
        </div>
      ))}
    </div>
  )
}

// * Who went with you: one row of name chips with how often; tap one for the years.
function Buddies({ buddies }) {
  const [open, setOpen] = useState(null)
  const chosen = buddies.find(b => b.name === open)
  return (
    <>
      <div style={label}>Who went with you</div>
      {buddies.length === 0
        ? <div style={{ ...card, padding: 12, fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>Tag friends on the festival and they appear here.</div>
        : <div style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {buddies.map(b => (
              <button key={b.name} type="button" aria-expanded={open === b.name} onClick={() => setOpen(open === b.name ? null : b.name)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '3px 10px 3px 4px', borderRadius: 99, cursor: 'pointer', background: open === b.name ? '#1a1a30' : '#13131f', border: `1px solid ${open === b.name ? 'var(--accent)' : '#1f1f35'}`, color: '#e2e0ff', fontSize: 13, fontFamily: "'DM Sans', sans-serif", maxWidth: '100%' }}>
                <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: '50%', flex: 'none', display: 'grid', placeItems: 'center', background: '#2a2450', fontFamily: SYNE, fontWeight: 800, fontSize: 12 }}>{b.name.slice(0, 1).toUpperCase()}</span>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{b.name}</span>
                <span style={{ fontFamily: MONO, fontSize: 11, color: 'var(--accent)' }}>{b.editions}×</span>
              </button>
            ))}
          </div>
          {chosen && <div role="note" style={{ fontFamily: MONO, fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.6, padding: '8px 4px 0' }}>Went together {chosen.editions}×: {chosen.years.join(', ')}{chosen.streak > 1 ? ` · ${chosen.streak} years in a row` : ''}</div>}
        </div>}
    </>
  )
}

function StatsTab({ group, edition, stats, compare, buddies, badges }) {
  const tiles = [[stats.acts, 'acts seen'], [stats.days, stats.days === 1 ? 'day' : 'days'], [stats.discoveries, 'new to you'], stats.topStage ? [stats.topStage.name, 'most-seen stage'] : [stats.favourites, 'favourites']]
  const dayRows = stats.perDay.filter(d => d.avg != null)
  const fest = badges?.list ? badges.list.filter(b => b.group === 'festivals') : []
  const shown = [...fest.filter(b => b.earned), ...fest.filter(b => !b.earned)].slice(0, 8)
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, marginBottom: 10 }}>
        {tiles.map(([v, l]) => (
          <div key={l} style={{ ...card, margin: 0, padding: '10px 12px' }}>
            <b style={{ display: 'block', fontFamily: SYNE, fontWeight: 800, fontSize: 22, lineHeight: 1.1, overflowWrap: 'anywhere' }}>{v}</b>
            <span style={{ fontFamily: MONO, fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{l}</span>
          </div>
        ))}
      </div>
      {dayRows.length > 0 && (
        <div style={{ ...card, padding: '12px 14px' }}>
          <div style={label}>Average rating by day{stats.bestDay ? ` · best: day ${stats.bestDay}` : ''}</div>
          <Bars rows={dayRows.map(d => ({ label: `Day ${d.day}`, value: d.avg, text: d.avg }))} max={5} />
        </div>
      )}
      {compare.length > 1 && (
        <div style={{ ...card, padding: '12px 14px' }}>
          <div style={label}>Editions compared · acts seen</div>
          <Bars rows={compare.map(c => ({ label: String(c.year), value: c.acts }))} max={Math.max(...compare.map(c => c.acts))} />
          <div style={{ fontFamily: MONO, fontSize: 10.5, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.6 }}>
            {compare.length} editions, {group.streak > 1 ? `${group.streak} years in a row at best` : 'not in consecutive years yet'}.
          </div>
        </div>
      )}
      <Buddies buddies={buddies} />
      {shown.length > 0 && (
        <>
          <div style={label}>Festival badges · {fest.filter(b => b.earned).length} of {fest.length}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: 8 }}>
            {shown.map(b => (
              <div key={b.id} style={{ ...card, margin: 0, padding: '10px 4px 8px', textAlign: 'center', opacity: b.earned ? 1 : 0.45 }}>
                <div aria-hidden="true" style={{ width: 38, height: 38, borderRadius: '50%', margin: '0 auto 5px', display: 'grid', placeItems: 'center', fontSize: 18, border: `2px solid ${b.earned ? (TIER_COLOURS[b.tier] || 'var(--accent)') : '#3a3a52'}` }}>{b.icon}</div>
                <b style={{ display: 'block', fontSize: 10, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{b.name}</b>
                <small style={{ fontFamily: MONO, fontSize: 9, color: 'var(--text-muted)' }}>{b.earned ? (b.tier === 'earned' ? 'earned' : b.tier) : 'locked'}</small>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function MemoriesTab({ edition, stats, entry, colour, onMemory, onTag, onNotify }) {
  const content = shareCardContent(edition)
  const [busy, setBusy] = useState(false)
  const share = async () => {
    setBusy(true)
    try {
      const result = await shareCanvas(drawFestivalCard(content, colour), `settracker-${content.title.replace(/\s+/g, '-')}.png`, content.title)
      if (result === 'downloaded') onNotify('Image downloaded')
      else if (result === 'failed') onNotify('Could not create image', 'error')
    } finally { setBusy(false) }
  }
  const tag = ([id, text]) => (
    <button key={id} type="button" aria-pressed={!!entry.tags[id]} onClick={() => onTag(id, !entry.tags[id])}
      style={{ ...ghost, flex: '1 1 110px', background: entry.tags[id] ? 'var(--accent)' : '#1a1a30', color: entry.tags[id] ? '#0c0c14' : 'var(--accent)' }}>{text}</button>
  )
  return (
    <>
      <div style={label}>How was it?</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>{FESTIVAL_TAGS.map(tag)}</div>
      <div style={label}>Best moment of each day</div>
      <div style={card}>
        {stats.perDay.map(d => (
          <label key={`${edition.id}-${d.day}`} style={{ display: 'block', padding: '10px 14px', borderBottom: '1px solid #1a1a24', fontFamily: MONO, fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
            {(stats.days > 1 ? fmtDate(dayDate(edition, d.day), { weekday: 'long' }) : 'The day').toUpperCase()}
            <input defaultValue={d.memory} maxLength={200} placeholder="One sentence…" onBlur={e => { if (e.target.value.trim() !== d.memory) onMemory(d.day, e.target.value) }}
              style={{ ...input, marginTop: 4 }} />
          </label>
        ))}
      </div>
      <div style={label}>Share card</div>
      <div data-keep-colour="" style={{ borderRadius: 14, padding: 16, background: colour, color: BAND_TEXT, marginBottom: 10 }}>
        <Band name={content.name} year={content.year} colour="rgba(255,255,255,0.38)" height={46} />
        <div style={{ fontFamily: SYNE, fontWeight: 800, fontSize: 21, marginTop: 12 }}>{content.title}</div>
        {content.top.length > 0
          ? <ol style={{ margin: '8px 0 0 18px', padding: 0, fontWeight: 600, fontSize: 13, lineHeight: 1.7 }}>{content.top.map(n => <li key={n}>{n}</li>)}</ol>
          : <div style={{ fontSize: 12.5, marginTop: 6 }}>Add acts to the festival to fill the top 5.</div>}
        <div style={{ fontFamily: MONO, fontSize: 10, marginTop: 10, opacity: 0.75 }}>{content.footer}</div>
      </div>
      <button type="button" style={{ ...ghost, width: '100%' }} disabled={busy} onClick={share}>{busy ? 'Making the image…' : 'Share card'}</button>
    </>
  )
}

// * Three colour families for the wristbands; the choice is saved with your settings.
function PalettePicker({ value, onPick }) {
  return (
    <div role="radiogroup" aria-label="Wristband colours" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
      <span style={{ ...label, margin: '0 4px 0 0' }}>Wristband colours</span>
      {Object.entries(BAND_PALETTES).map(([id, p]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onPick(id)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 40, padding: '0 10px', borderRadius: 99, cursor: 'pointer', background: value === id ? '#1a1a30' : 'none', border: `1px solid ${value === id ? 'var(--accent)' : '#1f1f35'}`, color: '#e2e0ff', fontFamily: MONO, fontSize: 11 }}>
          <span data-keep-colour="" aria-hidden="true" style={{ display: 'flex', borderRadius: 99, overflow: 'hidden' }}>{p.colours.slice(0, 3).map(c => <i key={c} style={{ width: 9, height: 14, background: c }} />)}</span>
          {p.label}
        </button>
      ))}
    </div>
  )
}

export default function FestivalBands({ concerts, settings, onUpdateSetting, onOpen, onNotify = () => {}, onAdd = () => {}, badges = null, useBack = () => {} }) {
  const today = localDay()
  const groups = useMemo(() => festivalGroups(concerts, { today }), [concerts, today])
  const [openKey, setOpenKey] = useState(null)
  const [editionId, setEditionId] = useState(null)
  const [tab, setTab] = useState('days')
  const group = groups.find(g => g.key === openKey) || null
  useBack(() => setOpenKey(null), !!group)
  const extras = useMemo(() => readExtras(settings?.[EXTRAS_KEY]), [settings])
  const edition = group ? (group.editions.find(e => e.id === editionId) || group.latest) : null
  const entry = edition ? entryFor(extras, edition.id) : null
  const stats = useMemo(() => edition ? editionStats(edition, extras, { seenBefore: artistsSeenBefore(concerts, edition, { today }) }) : null, [edition, extras, concerts, today])
  const compare = useMemo(() => group ? compareEditions(group, extras, concerts, { today }) : [], [group, extras, concerts, today])
  const buddies = useMemo(() => group ? festivalBuddies(group) : [], [group])
  const save = next => onUpdateSetting(EXTRAS_KEY, next)
  const palette = paletteId(settings?.wristbandColours)

  if (!group) {
    const days = groups.reduce((n, g) => n + g.editions.reduce((m, e) => m + festivalDayCount(e), 0), 0)
    if (!groups.length) return (
      <div style={{ textAlign: 'center', padding: '30px 18px', border: '1px dashed #1f1f35', borderRadius: 12, background: '#10101b', marginTop: 4 }}>
        <svg width="72" height="72" viewBox="0 0 80 80" aria-hidden="true"><rect x="8" y="28" width="64" height="24" rx="6" fill="none" stroke="var(--accent)" strokeWidth="2" /><path d="M16 28v24M64 28v24" stroke="var(--accent)" strokeWidth="2" /><circle cx="58" cy="40" r="3" fill="none" stroke="var(--accent)" strokeWidth="2" /><path d="M24 36h22M24 44h14" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" /></svg>
        <div style={{ fontFamily: SYNE, fontWeight: 800, fontSize: 17, color: '#c4c2f0', margin: '8px 0' }}>No festivals yet</div>
        <div style={{ fontFamily: MONO, fontSize: 12, lineHeight: 1.6, color: 'var(--text-muted)', marginBottom: 16 }}>Add a festival you went to and its wristband appears here, with the acts you saw.</div>
        <button type="button" style={ghost} onClick={onAdd}>Add festival</button>
      </div>
    )
    return (
      <div style={{ paddingBottom: 16 }}>
        <div style={{ fontSize: 13, lineHeight: 1.5, color: '#c4c2f0', margin: '4px 2px 10px' }}>Your festivals, one wristband each. Tap a band to open the festival: its days, stats and memories.</div>
        <div style={label}>{groups.length} {groups.length === 1 ? 'festival' : 'festivals'} · {days} {days === 1 ? 'day' : 'days'}</div>
        <PalettePicker value={palette} onPick={id => onUpdateSetting('wristbandColours', id)} />
        {groups.map(g => {
          const e = g.latest
          const acts = g.editions.reduce((n, x) => n + (x.acts || []).filter(a => a?.name).length, 0)
          return (
            <button key={g.key} type="button" onClick={() => { setOpenKey(g.key); setEditionId(null); setTab('days') }} aria-label={`${g.name}, open festival`}
              style={{ ...card, display: 'block', width: '100%', padding: 0, textAlign: 'left', cursor: 'pointer', color: '#e2e0ff' }}>
              <div style={{ margin: '12px 12px 10px' }}><Band name={g.name} year={new Date(`${e.date.slice(0, 10)}T00:00:00Z`).getUTCFullYear()} colour={bandColour(e, palette)} /></div>
              <div style={{ display: 'flex', gap: 6, padding: '0 12px 12px', flexWrap: 'wrap' }}>
                <span style={chip}>{g.editions.length} {g.editions.length === 1 ? 'edition' : 'editions'}</span>
                <span style={chip}>{festivalDayCount(e)} {festivalDayCount(e) === 1 ? 'day' : 'days'}</span>
                <span style={chip}>{acts} {acts === 1 ? 'act' : 'acts'}</span>
              </div>
            </button>
          )
        })}
      </div>
    )
  }

  const colour = bandColour(edition, palette)
  const where = [edition.venue, edition.city].filter(Boolean).join(', ')
  const range = edition.endDate && edition.endDate > edition.date ? `${fmtDate(edition.date, { day: 'numeric', month: 'short' })} – ${fmtDate(edition.endDate, { day: 'numeric', month: 'short', year: 'numeric' })}` : fmtDate(edition.date, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <div style={{ paddingBottom: 16 }}>
      <button type="button" onClick={() => setOpenKey(null)} style={{ ...ghost, border: 0, background: 'none', padding: '0 4px', marginBottom: 4 }}>‹ All festivals</button>
      <div style={{ ...label, margin: '0 4px 8px' }}>Festival · {group.editions.length} {group.editions.length === 1 ? 'edition' : 'editions'}</div>
      <div style={{ marginBottom: 10 }}><Band name={group.name} year={stats.year} colour={colour} height={84} /></div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        <span style={chip}>{range}</span>{where && <span style={chip}>{where}</span>}<span style={chip}>{stats.days} {stats.days === 1 ? 'day' : 'days'}</span>
      </div>
      {group.editions.length > 1 && (
        <>
          <div style={label}>Editions · tap one to switch</div>
          <div style={{ display: 'grid', gap: 5, marginBottom: 12 }}>
            {group.editions.map(e => (
              <button key={e.id} type="button" aria-pressed={e.id === edition.id} aria-label={`${group.name} ${e.date.slice(0, 4)}`} onClick={() => setEditionId(e.id)}
                style={{ padding: 0, border: e.id === edition.id ? '2px solid #e2e0ff' : '2px solid transparent', borderRadius: 9, background: 'none', cursor: 'pointer', minHeight: 44, display: 'block' }}>
                <Band name={group.name} year={e.date.slice(0, 4)} colour={bandColour(e, palette)} height={36} small />
              </button>
            ))}
          </div>
        </>
      )}
      <Segments value={tab} onChange={setTab} />
      {tab === 'days' && <DaysTab edition={edition} stats={stats} entry={entry} onOpen={onOpen} onSaveAct={(k, patch) => save(setActDetail(extras, edition.id, k, patch))} />}
      {tab === 'stats' && <StatsTab group={group} edition={edition} stats={stats} compare={compare} buddies={buddies} badges={badges} />}
      {tab === 'memories' && <MemoriesTab edition={edition} stats={stats} entry={entry} colour={colour} onNotify={onNotify}
        onMemory={(day, text) => save(setMemory(extras, edition.id, day, text))} onTag={(id, on) => save(setTag(extras, edition.id, id, on))} />}
    </div>
  )
}
