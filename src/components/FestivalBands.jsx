import { useEffect, useMemo, useState } from 'react'
import ModalOverlay from './ModalOverlay.jsx'
import { BAND_PALETTES, BAND_TEXT, paletteId, FESTIVAL_TAGS, festivalGroups, compareEditions, festivalBuddies, entryFor, readExtras, setActDetail, setMemory, setTag, actKey, editionStats, artistsSeenBefore, shareCardContent, festivalDayCount, bandColour, EXTRAS_KEY } from '../lib/festivals'
import { drawFestivalCard, shareCanvas, TIER_COLOURS } from '../lib/shareImage'
import { localDay } from '../lib/showDay'

// * Shows > Fest: one wristband per festival, and a festival page with its editions,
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

// * Plain one-colour drawings for the festival tags, like the bottom bar icons.
const TAG_PATHS = {
  camped: 'M3 20 12 5l9 15H3Zm6 0 3-6 3 6',
  mud: 'M4 17c2-2 4 2 8 0s6 2 8 0M7 20.5h10M9 6c1.5 2 1.5 3.5 0 4.5C7.5 9.5 7.5 8 9 6Zm6 2c1.5 2 1.5 3.5 0 4.5-1.5-1-1.5-2.5 0-4.5Z',
  rain: 'M7 14a4 4 0 0 1 0-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 16 14H7Zm1 3-1 3m5.5-3-1 3m5.5-3-1 3',
  heat: 'M12 4a2 2 0 0 0-2 2v8a4 4 0 1 0 4 0V6a2 2 0 0 0-2-2Zm0 6v7m5-10h3m-3 4h3',
  sunny: 'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0m4-9v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4',
  cold: 'M12 3v18M4.2 7.5l15.6 9m0-9-15.6 9M9.5 4.5l2.5 2 2.5-2m-5 15 2.5-2 2.5 2',
  windy: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7',
}
const TagIcon = ({ id }) => <svg className="st-tagicon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={TAG_PATHS[id]} /></svg>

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
  const days = stats.perDay.filter(d => d.count > 0 || stats.days > 1)
  const [open, setOpen] = useState(() => days[0]?.day ?? null)
  const [all, setAll] = useState(null)
  const stages = useMemo(() => [...new Set(Object.values(entry.acts).map(a => a.stage).filter(Boolean))].sort(), [entry])
  if (!stats.acts) return (
    <div className="st-fest__empty">
      No acts added for this edition yet. Add the line-up to the festival and the days appear here.
      <div style={{ marginTop: 10 }}><button type="button" style={ghost} onClick={() => onOpen(edition)}>Open festival</button></div>
    </div>
  )
  return days.map(d => {
    const sorted = [...d.acts].sort((a, b) => (entry.acts[actKey(a)]?.time || '99:99').localeCompare(entry.acts[actKey(b)]?.time || '99:99'))
    const isOpen = open === d.day
    const shown = all === d.day ? sorted : sorted.slice(0, 4)
    return (
      <div key={d.day} className="st-fest__day">
        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : d.day)}>
          <b>{stats.days > 1 ? fmtDate(dayDate(edition, d.day), { weekday: 'long' }) : 'The day'}</b>
          <span>{d.count} {d.count === 1 ? 'act' : 'acts'} {isOpen ? '⌄' : '›'}</span>
        </button>
        {isOpen && <>
          {sorted.length === 0 && <p className="st-fest__none">No acts on this day.</p>}
          {shown.map((a, i) => <ActRow key={actKey(a)} number={i + 1} act={a} entry={entry} stages={stages} editing={editing === actKey(a)} onToggle={() => setEditing(editing === actKey(a) ? null : actKey(a))} onSave={onSaveAct} />)}
          {sorted.length > shown.length && <button type="button" className="st-fest__more" onClick={() => setAll(d.day)}>+{sorted.length - shown.length} more</button>}
        </>}
      </div>
    )
  })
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

function MemoriesTab({ edition, stats, entry, colour, onMemory, onNotify }) {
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
  return (
    <>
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

export default function FestivalBands({ concerts, settings, onUpdateSetting, onOpen, onNotify = () => {}, onAdd = () => {}, badges = null, useBack = () => {}, onDetail = () => {}, renderPhoto = () => null }) {
  const today = localDay()
  const groups = useMemo(() => festivalGroups(concerts, { today }), [concerts, today])
  const [openKey, setOpenKey] = useState(null)
  const [editionId, setEditionId] = useState(null)
  const [tab, setTab] = useState('general')
  const group = groups.find(g => g.key === openKey) || null
  useBack(() => setOpenKey(null), !!group)
  const [tagsOpen, setTagsOpen] = useState(false)
  useBack(() => setTagsOpen(false), tagsOpen)
  useBack(() => setTab('general'), !!group && tab !== 'general')
  // * The page hides the add button while a festival is open.
  const inside = !!group
  useEffect(() => { onDetail(inside); return () => onDetail(false) }, [inside, onDetail])
  const extras = useMemo(() => readExtras(settings?.[EXTRAS_KEY]), [settings])
  const edition = group ? (group.editions.find(e => e.id === editionId) || group.latest) : null
  const entry = edition ? entryFor(extras, edition.id) : null
  const stats = useMemo(() => edition ? editionStats(edition, extras, { seenBefore: artistsSeenBefore(concerts, edition, { today }) }) : null, [edition, extras, concerts, today])
  const compare = useMemo(() => group ? compareEditions(group, extras, concerts, { today }) : [], [group, extras, concerts, today])
  const buddies = useMemo(() => group ? festivalBuddies(group) : [], [group])
  const save = next => onUpdateSetting(EXTRAS_KEY, next)
  const palette = paletteId(settings?.wristbandColours)

  if (!group) {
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
        {groups.map(g => {
          const e = g.latest
          const acts = g.editions.reduce((n, x) => n + (x.acts || []).filter(a => a?.name).length, 0)
          return (
            <button key={g.key} type="button" onClick={() => { setOpenKey(g.key); setEditionId(null); setTab('general') }} aria-label={`${g.name}, open festival`}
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
  const long = { day: 'numeric', month: 'short', year: 'numeric' }
  const range = edition.endDate && edition.endDate > edition.date ? `${fmtDate(edition.date, { day: 'numeric', month: 'short' })} – ${fmtDate(edition.endDate, long)}` : fmtDate(edition.date, long)
  const picked = FESTIVAL_TAGS.filter(([id]) => entry.tags[id])
  const friends = (Array.isArray(edition.friends) ? edition.friends : String(edition.friends || '').split(';')).map(f => String(f).trim()).filter(Boolean)
  const photo = renderPhoto(edition)
  // * Editions run newest first, so the left arrow goes back in time.
  const at = group.editions.findIndex(e => e.id === edition.id)
  const step = by => setEditionId(group.editions[at + by].id)
  const year = group.editions.length < 2 ? stats.year : (
    <span className="st-fest__year">
      <button type="button" aria-label="Earlier year" disabled={at >= group.editions.length - 1} onClick={() => step(1)}>‹</button>
      <b>{stats.year}</b>
      <button type="button" aria-label="Later year" disabled={at <= 0} onClick={() => step(-1)}>›</button>
    </span>
  )
  return (
    <div className="st-fest">
      <button type="button" className="st-fest__back" onClick={() => { setTab('general'); setOpenKey(null) }}>‹ All festivals</button>
      <Band name={group.name} year={year} colour={colour} />
      <div className="st-binder st-fest__tabs" role="tablist" aria-label="Festival">
        {[['general', 'General'], ['days', 'Line-up'], ['stats', 'Stats'], ['memories', 'Memories']].map(([id, text]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{text}</button>
        ))}
      </div>
      <div className="st-panel">
        {tab === 'general' && <>
          <button type="button" className="st-fest__photo" onClick={() => onOpen(edition)} aria-label={photo ? 'Open this edition' : 'Add a photo'}>
            {photo || <span>Add a photo ›</span>}
          </button>
          <dl className="st-fest__facts">
            <div><dt>when</dt><dd>{range}</dd></div>
            {where && <div><dt>where</dt><dd>{where}</dd></div>}
            {friends.length > 0 && <div><dt>with</dt><dd>{friends.join(', ')}</dd></div>}
            <div><dt>how it was</dt><dd><button type="button" aria-haspopup="dialog" aria-label="How was it? Change the tags" onClick={() => setTagsOpen(true)}>
              {picked.map(([id, text], i) => <em key={id}>{i > 0 && '· '}<TagIcon id={id} />{text.toLowerCase()}</em>)}{picked.length === 0 && 'add'}<i aria-hidden="true">✎</i>
            </button></dd></div>
            {Number(edition.rating) > 0 && <div><dt>rating</dt><dd className="st-fest__stars">{stars(Number(edition.rating))}</dd></div>}
          </dl>
        </>}
        {tab === 'days' && <>
          <DaysTab key={edition.id} edition={edition} stats={stats} entry={entry} onOpen={onOpen} onSaveAct={(k, patch) => save(setActDetail(extras, edition.id, k, patch))} />
          <div className="st-fest__links"><button type="button" onClick={() => onOpen(edition)}>Edit line-up ›</button></div>
        </>}
        {tab === 'stats' && <StatsTab group={group} edition={edition} stats={stats} compare={compare} buddies={buddies} badges={badges} />}
        {tab === 'memories' && <MemoriesTab edition={edition} stats={stats} entry={entry} colour={colour} onNotify={onNotify}
          onMemory={(day, text) => save(setMemory(extras, edition.id, day, text))} />}
      </div>
      {tagsOpen && (
        <ModalOverlay label="How was it?" onDismiss={() => setTagsOpen(false)} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: '0 28px', background: 'rgba(0,0,0,0.55)' }}>
          <div className="st-pop" tabIndex={-1} data-initial-focus>
            <div className="st-pop__head"><h2>How was it?</h2><button type="button" aria-label="Close" onClick={() => setTagsOpen(false)}>×</button></div>
            <div className="st-fest__pick">
              {FESTIVAL_TAGS.map(([id, text]) => <button key={id} type="button" aria-pressed={!!entry.tags[id]} onClick={() => save(setTag(extras, edition.id, id, !entry.tags[id]))}><TagIcon id={id} />{text}</button>)}
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  )
}
