import { useBackButton } from '../hooks/useBackButton'
import { LEVEL } from '../lib/backStack'
import { useEffect, useMemo, useRef, useState } from 'react'
import ModalOverlay from './ModalOverlay'
import NoteBurst from './NoteBurst'
import YearArt from './YearArt'
import ShowControlSheet from './ShowControlSheet'
import { reviewFor, reviewYears, reviewSlides, slideContent, colourFor, bestShow, groupShows, newestFirst, priciestShow } from '../lib/yearReview'
import { drawSlideImage, shareCanvas } from '../lib/shareImage'
import { attendedShows } from '../lib/milestones'
import { swipeDirection } from '../lib/swipe'
import { canPlay } from '../lib/funPrefs'
import { localDay } from '../lib/showDay'
import { loadPhotoBlob, loadPhotoBitmap } from '../lib/photoLoad'

const fmt = v => typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('en-GB') : String(v)) : v

// * Counts up to a number in about 0.7 s; with Reduce Motion (or Animations off) it just
// * shows the number.
function Count({ value }) {
  const [shown, setShown] = useState(canPlay('animations') ? 0 : value)
  useEffect(() => {
    if (!canPlay('animations')) { setShown(value); return undefined }
    let raf = 0
    const start = performance.now()
    const tick = now => { const p = Math.min(1, (now - start) / 700); setShown(Number.isInteger(value) ? Math.round(value * (1 - Math.pow(1 - p, 3))) : Math.round(value * (1 - Math.pow(1 - p, 3)) * 10) / 10); if (p < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{fmt(shown)}</>
}

// * Object URLs for the stored pictures a slide wants; slides without pictures load nothing.
function usePhotoUrls(paths) {
  const key = paths.join('|')
  const [urls, setUrls] = useState({})
  useEffect(() => {
    let live = true
    const made = []
    Promise.all(paths.map(async p => { const b = await loadPhotoBlob(p); if (!b) return null; const u = URL.createObjectURL(b); made.push(u); return [p, u] }))
      .then(list => { if (live) setUrls(Object.fromEntries(list.filter(Boolean))) })
    return () => { live = false; made.forEach(u => URL.revokeObjectURL(u)) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return urls
}

function Story({ review, onClose, onNotify }) {
  const slides = useMemo(() => reviewSlides(review), [review])
  const [index, setIndex] = useState(0)
  const touch = useRef(null)
  const last = slides.length - 1
  const go = d => setIndex(i => Math.max(0, Math.min(last, i + d)))
  const slide = slides[index]
  const content = slideContent(slide.id, review)
  const base = colourFor(index)
  const photoUrls = usePhotoUrls(content.photos || [])
  const shown = (content.photos || []).map(p => photoUrls[p]).filter(Boolean)
  // * A cover slide puts the show's cover behind the text (darkened so the text stays readable).
  const cover = !!content.cover && shown.length > 0
  const colour = cover ? { bg: base.bg, fg: '#ffffff' } : base
  const share = async () => {
    const bitmaps = (await Promise.all((content.photos || []).map(loadPhotoBitmap))).filter(Boolean)
    const result = await shareCanvas(drawSlideImage(content, base, review.label, bitmaps), `settracker-${review.label.replace(/\s+/g, '-')}-${index + 1}.png`, `My ${review.label} in shows`)
    if (result === 'downloaded') onNotify('Image downloaded')
    else if (result === 'failed') onNotify('Could not create image', 'error')
  }
  const btn = { minHeight: 44, minWidth: 88, padding: '0 16px', borderRadius: 12, border: `2px solid ${colour.fg}`, background: 'none', color: colour.fg, fontWeight: 700, fontSize: 15, cursor: 'pointer' }
  return (
    <ModalOverlay label={`${review.label} in review`} onDismiss={onClose} style={{ position: 'absolute', inset: 0 }}>
      <div onKeyDown={e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}
        onTouchStart={e => { touch.current = e.touches[0].clientX }} onTouchEnd={e => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1) }}
        style={{ '--slide-bg': colour.bg, position: 'absolute', inset: 0, background: cover ? `linear-gradient(rgba(0,0,0,0.38), rgba(0,0,0,0.72)), url(${shown[0]}) center / cover ${colour.bg}` : colour.bg, color: colour.fg, display: 'flex', flexDirection: 'column', padding: 'max(16px, env(safe-area-inset-top)) 20px max(16px, env(safe-area-inset-bottom))', boxSizing: 'border-box', overflowY: 'auto' }}>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <div role="progressbar" aria-label="Story progress" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={index + 1} style={{ flex: 1, display: 'flex', gap: 4 }}>
            {slides.map((s, i) => <span key={s.id} style={{ flex: 1, height: 5, borderRadius: 3, background: colour.fg, opacity: i <= index ? 1 : 0.3 }} />)}
          </div>
          <button type="button" data-initial-focus="" onClick={onClose} aria-label="Close" style={{ ...btn, minWidth: 44, padding: 0, border: 0, fontSize: 28, lineHeight: 1 }}>×</button>
        </div>
        <div key={`${review.period}-${slide.id}`} className="review-slide" aria-live="polite" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10, padding: '16px 0', minHeight: 0 }}>
          {!content.grid && !cover && <YearArt kind={content.art} />}
          {content.grid && (() => {
            const tile = i => <div key={i} aria-hidden="true" style={{ background: colour.fg, opacity: 0.22, borderRadius: 12, aspectRatio: '1' }} />
            const small = [0, 1, 2].map(i => shown[i + 1] ? <img key={shown[i + 1]} src={shown[i + 1]} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 12 }} /> : tile(i))
            return <div style={{ display: 'grid', gap: 8 }}>{shown[0] ? <img src={shown[0]} alt="" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 16 }} /> : <div aria-hidden="true" style={{ background: colour.fg, opacity: 0.22, borderRadius: 16, aspectRatio: '4 / 3' }} />}<div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>{small}</div></div>
          })()}
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.9 }}>{content.kicker}</div>
          {content.big !== undefined && <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, lineHeight: 1.05, overflowWrap: 'anywhere', fontSize: content.bigIsNumber ? 'clamp(64px, 24vw, 120px)' : 'clamp(32px, 11vw, 52px)' }}>{content.bigIsNumber && typeof content.big === 'number' ? <Count value={content.big} /> : content.big}</div>}
          {content.suffix && <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 22 }}>{content.suffix}</div>}
          {content.lines.map((line, i) => <div key={i} className="review-row" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.35, overflowWrap: 'anywhere', animationDelay: `${i * 0.1}s` }}>{line}</div>)}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" onClick={() => go(-1)} disabled={index === 0} style={{ ...btn, opacity: index === 0 ? 0.4 : 1 }}>Back</button>
          <button type="button" onClick={share} style={{ ...btn, border: 0, background: colour.fg, color: colour.bg }}>Share</button>
          <button type="button" onClick={() => (index === last ? onClose() : go(1))} style={btn}>{index === last ? 'Done' : 'Next'}</button>
        </div>
      </div>
    </ModalOverlay>
  )
}

// * Four colours for the four biggest across all years, grey for the rest: a genre keeps its colour in every year.
const PIE = ['#a78bfa', '#f472b6', '#38bdf8', '#fb923c', '#8b89ab']
// * The Mono look turns everything grey, so there the slices differ in lightness instead.
const PIE_MONO = ['#ececec', '#c0c0c0', '#959595', '#6f6f6f', '#4d4d4d']
const OTHERS = PIE.length - 1

// * The four biggest names over all your shows, and whether anything is left for Others.
const pieOrder = counts => {
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return { order: sorted.slice(0, OTHERS).map(x => x[0]), hasOthers: sorted.length > OTHERS }
}

// * A ring with a fixed colour per name (the four biggest of all time) and the rest together in grey.
// * A number that runs from the one it showed before to the new one (about 0.65 s). A number with a
// * prefix such as €920 works too; anything else ("–") just appears. With Reduce Motion it just changes.
function Tween({ value }) {
  const text = String(value)
  const m = text.match(/^(\D*)(\d+)$/)
  const target = m ? Number(m[2]) : null
  const [shown, setShown] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (target === null || !canPlay('animations')) { from.current = target; setShown(target); return undefined }
    const a = from.current ?? target
    if (a === target) { setShown(target); return undefined }
    let raf = 0
    const start = performance.now()
    const tick = now => {
      const p = Math.min(1, (now - start) / 650)
      const v = Math.round(a + (target - a) * (1 - Math.pow(1 - p, 3)))
      from.current = v; setShown(v)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return <>{target === null ? text : m[1] + shown}</>
}

function Pie({ label, counts, order, hasOthers, mono }) {
  const slots = [...order, 'Others']
  const own = Object.fromEntries(slots.map(n => [n, 0]))
  for (const [n, v] of Object.entries(counts)) own[order.includes(n) ? n : 'Others'] += v
  const parts = slots.map(n => [n, own[n]]).filter(x => x[1] > 0)
  const total = parts.reduce((n, x) => n + x[1], 0)
  const round = 2 * Math.PI * 38
  const colourOf = n => (mono ? PIE_MONO : PIE)[n === 'Others' ? OTHERS : order.indexOf(n)]
  let done = 0
  return (
    <div className="st-pie">
      <svg width="92" height="92" viewBox="0 0 100 100" role="img" aria-label={`${label}: ${parts.map(([n, v]) => `${n} ${v}`).join(', ') || 'nothing yet'}`}>
        {total === 0 && <circle cx="50" cy="50" r="38" fill="none" stroke="#2a2750" strokeWidth="16" />}
        {/* One fixed slot per name, so a slice grows or shrinks in place when the year changes. */}
        {slots.map(n => {
          const value = own[n]
          const size = total ? (value / total) * round : 0
          const slice = <circle key={n} className="st-pie__arc" cx="50" cy="50" r="38" fill="none" stroke={colourOf(n)} strokeWidth="16" strokeDasharray={value ? `${Math.max(0, size - 1.5)} ${round - size + 1.5}` : `0 ${round}`} strokeDashoffset={-done} transform="rotate(-90 50 50)" />
          done += size
          return slice
        })}
        <text x="50" y="53" textAnchor="middle" fill="#9491b8" style={{ font: "9px 'DM Mono', monospace" }}>{label}</text>
      </svg>
      <div className="st-pie__key" aria-hidden="true">{slots.filter(n => n !== 'Others' || hasOthers).map(n => <span key={n} style={{ opacity: own[n] ? 1 : 0.35 }}><i style={{ background: colourOf(n) }} />{n}</span>)}</div>
    </div>
  )
}

const NOTE_ONE = <><path d="M9 16V3q5 1 7 6" /><ellipse cx="6" cy="16.5" rx="3.4" ry="2.6" fill="currentColor" /></>
const NOTE_TWO = <><path d="M7 17V5l10-3v12" /><ellipse cx="4.5" cy="17.5" rx="3" ry="2.3" fill="currentColor" /><ellipse cx="14.5" cy="14.5" rx="3" ry="2.3" fill="currentColor" /></>
const NOTES = [['13%', 14, '#a78bfa', 0, NOTE_TWO], ['22%', 36, '#f472b6', 1.3, NOTE_ONE], ['74%', 6, '#f472b6', 2.2, NOTE_ONE], ['83%', 30, '#38bdf8', 0.7, NOTE_TWO]]

// * The record that stands where the 0 of the year is; tapping it plays the story.
function Record({ disabled, onClick, label }) {
  return (
    <button type="button" className="st-record" aria-label={label} disabled={disabled} onClick={onClick}>
      <svg width="34" height="34" viewBox="0 0 160 160" aria-hidden="true" focusable="false">
        <circle cx="80" cy="80" r="78" fill="#e2e0ff" />
        <g className="st-record__turn">{[68, 58, 48].map(r => <circle key={r} cx="80" cy="80" r={r} fill="none" stroke="#0c0c14" strokeOpacity=".3" strokeWidth="3" strokeDasharray={`${r * 3} ${r * 1.2}`} />)}</g>
        <circle cx="80" cy="80" r="36" fill="#f472b6" />
        <path d="M70 62l30 18-30 18z" fill="#0c0c14" />
      </svg>
    </button>
  )
}

// * The Year tab in Stats: swipe or pick a year, see what you heard and spent, play the story.
const dayText = d => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const row = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 52, padding: '6px 2px', border: 0, borderBottom: '1px solid #1f1f35', background: 'none', color: '#e2e0ff', textAlign: 'left', cursor: 'pointer' }
const tap = onClick => ({ role: 'button', tabIndex: 0, onClick, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } })

export default function YearReview({ concerts, settings = {}, onNotify = () => {}, costOf = c => Number(c.ticketPrice) || 0, onOpen = () => {}, onGo = () => {} }) {
  const today = localDay()
  const years = useMemo(() => reviewYears(concerts, today), [concerts, today])
  const [period, setPeriod] = useState(years[0] || 'all')
  const [open, setOpen] = useState(false)
  const [older, setOlder] = useState(false)
  const [list, setList] = useState(null)
  useBackButton(() => setList(current => ({ kind: current.kind })), !!list?.group, LEVEL.inner)
  const [slide, setSlide] = useState('')
  const start = useRef(null)
  const [burst, setBurst] = useState(0)
  const opening = useRef(0)
  useEffect(() => () => clearTimeout(opening.current), [])
  // * The notes get a moment to fly before the story covers them.
  const play = () => {
    setBurst(n => n + 1)
    clearTimeout(opening.current)
    opening.current = setTimeout(() => setOpen(true), canPlay('animations') ? 800 : 0)
  }
  const review = useMemo(() => reviewFor(concerts, period, { today, ratingMax: settings.ratingSystem || 5, venueInfo: settings.venueInfo || {}, artistPhotos: settings.artistPhotos || {} }), [concerts, period, today, settings.ratingSystem, settings.venueInfo, settings.artistPhotos])
  const shows = useMemo(() => attendedShows(concerts, today).filter(c => period === 'all' || c.date.startsWith(String(period))), [concerts, period, today])

  if (years.length === 0) return <p className="st-year__empty">Log a show you attended and your year in review appears here.</p>

  const pages = [...years, 'all']
  const go = next => {
    if (next === undefined || next === period) return
    setSlide(pages.indexOf(next) > pages.indexOf(period) ? 'st-from-right' : 'st-from-left')
    clearTimeout(opening.current)
    setBurst(0)
    setPeriod(next)
  }
  const down = e => { start.current = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null }
  const up = e => {
    const dir = swipeDirection(start.current, { x: e.clientX, y: e.clientY, t: e.timeStamp }, window.innerWidth)
    start.current = null
    if (dir) go(pages[pages.indexOf(period) + dir])
  }

  const genres = {}, sizes = {}
  for (const c of shows) {
    for (const g of [].concat(c.genre || []).filter(Boolean)) genres[g] = (genres[g] || 0) + 1
    const size = c.type === 'festival' ? 'Festival' : c.venueSize
    if (size) sizes[size] = (sizes[size] || 0) + 1
  }
  const allKeys = useMemo(() => {
    const g = {}, z = {}
    for (const c of attendedShows(concerts, today)) {
      for (const n of [].concat(c.genre || []).filter(Boolean)) g[n] = (g[n] || 0) + 1
      const size = c.type === 'festival' ? 'Festival' : c.venueSize
      if (size) z[size] = (z[size] || 0) + 1
    }
    return { genres: pieOrder(g), sizes: pieOrder(z) }
  }, [concerts, today])
  const costs = shows.map(costOf).filter(n => n > 0)
  const spent = Math.round(costs.reduce((n, v) => n + v, 0))
  const money = [
    [`€${spent}`, 'spent'],
    [costs.length ? `€${Math.round(spent / costs.length)}` : '–', 'per show'],
    [costs.length ? `€${Math.round(Math.max(...costs))}` : '–', 'priciest'],
  ]
  const counts = [
    [review.shows, review.shows === 1 ? 'show' : 'shows', 'shows'], [review.festivals, review.festivals === 1 ? 'festival' : 'festivals', 'festivals'],
    [review.cityCount, review.cityCount === 1 ? 'city' : 'cities', 'cities'], [review.countries.length, review.countries.length === 1 ? 'country' : 'countries', 'countries'],
  ]
  const priciest = costs.length ? priciestShow(shows, costOf) : null
  const bestOne = bestShow(shows)
  const openShow = c => { setList(null); onOpen(c) }
  const artist = review.topArtists[0], venue = review.topVenues[0], friend = review.topFriends[0], best = review.best
  const highlights = [
    artist && ['most seen', artist.name, `${artist.count}×`, () => onGo({ view: 'artists', artist: artist.name })],
    best && ['best night', best.artist, `${best.rating}★`, bestOne && (() => onOpen(bestOne))],
    venue && ['home venue', venue.name, `${venue.count}×`, () => onGo({ view: 'venues', venue: venue.name })],
    friend && ['most with', friend.name, `${friend.count}×`, () => onGo({ view: 'friends', friend: friend.name })],
  ].filter(Boolean)
  // * What the list pop-up shows: the shows of a kind, or the cities / countries with a drill-in to their shows.
  const sheet = (() => {
    if (!list) return null
    const grouped = list.kind === 'cities' || list.kind === 'countries'
    if (grouped && !list.group) return { title: list.kind === 'cities' ? 'Cities' : 'Countries', groups: groupShows(shows, list.kind === 'cities' ? 'city' : 'country') }
    const own = list.group ? list.group.shows : list.kind === 'festivals' ? shows.filter(c => c.type === 'festival') : shows
    return { title: list.group ? list.group.name : list.kind === 'festivals' ? 'Festivals' : 'Shows', back: list.group ? list.kind === 'cities' ? 'Cities' : 'Countries' : null, shows: newestFirst(own) }
  })()
  const label = review.label
  const zero = period === 'all' ? -1 : label.indexOf('0')
  const record = <span className="st-record-wrap"><Record disabled={review.shows === 0} onClick={play} label={`Play your ${label} in shows`} /><NoteBurst run={burst} /></span>
  const recent = years.slice(0, 3)
  const chosenOlder = period !== 'all' && !recent.includes(period)
  const pill = (value, text, on = period === value, extra = {}) => <button key={text} type="button" className="st-pill st-year__pill" aria-pressed={on} onClick={() => go(value)} {...extra}>{text}</button>

  return (
    <div className="st-year" data-no-swipe="" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { start.current = null }}>
      <div className="st-year__head">
        {NOTES.map(([left, top, color, delay, shape], i) => <svg key={i} className="st-note" style={{ left, top, color, animationDelay: `-${delay}s` }} width="20" height="22" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{shape}</svg>)}
        <h2 className={zero < 0 ? 'st-year__long' : undefined}>
          {zero < 0 ? label : <><span>{label.slice(0, zero)}</span><span className="st-year__sr">0</span>{record}<span>{label.slice(zero + 1)}</span></>}
        </h2>
      </div>
      {period !== 'all' && <p className="st-year__hint">{review.shows === 0 ? `No shows logged for ${label} yet` : 'tap the record to play your year'}</p>}
      <div className="st-year__pills" role="group" aria-label="Year">
        {recent.map(y => pill(y, String(y)))}
        {years.length > 3 && <button type="button" className="st-pill st-year__pill" aria-haspopup="dialog" aria-pressed={chosenOlder} onClick={() => setOlder(true)}>{chosenOlder ? period : 'older'} ▾</button>}
        {pill('all', 'All time')}
      </div>
      <div className="st-tickets">{counts.map(([v, w, kind]) => <div key={kind}>{v > 0 ? <button type="button" className="st-tick" aria-label={`${v} ${w}: see the list`} onClick={() => setList({ kind })}><b><Tween value={v} /></b><small>{w}</small></button> : <><b><Tween value={v} /></b><small>{w}</small></>}</div>)}</div>
      <div className="st-pies"><Pie label="genres" counts={genres} {...allKeys.genres} mono={settings.colorTheme === 'mono'} /><Pie label="venues" counts={sizes} {...allKeys.sizes} mono={settings.colorTheme === 'mono'} /></div>
      <div className="st-tickets">{money.map(([v, w]) => <div key={w}>{w === 'priciest' && priciest ? <button type="button" className="st-tick" aria-label={`${v} priciest: open that show`} onClick={() => onOpen(priciest)}><b><Tween value={v} /></b><small>{w}</small></button> : <><b><Tween value={v} /></b><small>{w}</small></>}</div>)}</div>
      <div key={String(period)} className={slide}>
        <dl className="st-facts">{highlights.map(([w, name, n, go]) => <div key={w} {...(go ? { ...tap(go), 'data-tap': '' } : {})}><dt>{w}</dt><dd>{name}</dd><span>{n}</span></div>)}</dl>
      </div>
      {older && (
        <ModalOverlay label="Older years" onDismiss={() => setOlder(false)} style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(5,5,10,.55)' }}>
          <div className="st-finish">
            <div className="st-finish__head"><h2>Older years</h2><button type="button" aria-label="Close" onClick={() => setOlder(false)}>×</button></div>
            {years.slice(3).map(y => <button key={y} type="button" className="st-go" aria-pressed={period === y} onClick={() => { setOlder(false); go(y) }}><span><b>{y}</b></span><i aria-hidden="true">›</i></button>)}
          </div>
        </ModalOverlay>
      )}
      {sheet && (
        <ShowControlSheet title={sheet.title} onClose={() => setList(null)}>
          {sheet.back && <button type="button" style={{ ...row, minHeight: 40, color: 'var(--accent)', fontSize: 13 }} onClick={() => setList({ kind: list.kind })}>‹ {sheet.back}</button>}
          {sheet.groups && sheet.groups.map(g => (
            <button key={g.name} type="button" style={row} onClick={() => setList({ kind: list.kind, group: g })}>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', font: "700 15px 'DM Sans', sans-serif" }}>{g.name}</b><small style={{ font: "11px 'DM Mono', monospace", color: 'var(--text-muted)' }}>{g.shows.length} {g.shows.length === 1 ? 'show' : 'shows'}{list.kind === 'cities' && g.country ? ` · ${g.country}` : ''}</small></span><i aria-hidden="true" style={{ fontStyle: 'normal', color: 'var(--accent)' }}>›</i>
            </button>
          ))}
          {sheet.shows && sheet.shows.map(c => (
            <button key={c.id || c.date + c.artist} type="button" style={row} onClick={() => openShow(c)}>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', font: "700 15px 'DM Sans', sans-serif" }}>{c.artist}</b><small style={{ font: "11px 'DM Mono', monospace", color: 'var(--text-muted)' }}>{dayText(c.date)}{c.venue ? ` · ${c.venue}` : ''}{c.type === 'festival' && list.kind !== 'festivals' ? ' · festival' : ''}</small></span><i aria-hidden="true" style={{ fontStyle: 'normal', color: 'var(--accent)' }}>›</i>
            </button>
          ))}
        </ShowControlSheet>
      )}
      {open && <Story review={review} onClose={() => setOpen(false)} onNotify={onNotify} />}
    </div>
  )
}
