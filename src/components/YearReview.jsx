import { useEffect, useMemo, useRef, useState } from 'react'
import ModalOverlay from './ModalOverlay'
import YearArt from './YearArt'
import { reviewFor, reviewYears, reviewSlides, slideContent, colourFor } from '../lib/yearReview'
import { drawSlideImage, shareCanvas } from '../lib/shareImage'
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

// * The Year tab in Stats: pick a year or All time, see the numbers, play the story.
export default function YearReview({ concerts, settings = {}, onNotify = () => {} }) {
  const today = localDay()
  const years = useMemo(() => reviewYears(concerts, today), [concerts, today])
  const [period, setPeriod] = useState(years[0] || 'all')
  const [open, setOpen] = useState(false)
  const review = useMemo(() => reviewFor(concerts, period, { today, ratingMax: settings.ratingSystem || 5, venueInfo: settings.venueInfo || {}, artistPhotos: settings.artistPhotos || {} }), [concerts, period, today, settings.ratingSystem, settings.venueInfo, settings.artistPhotos])
  const facts = [
    [review.shows, review.shows === 1 ? 'show' : 'shows'], [review.festivals, review.festivals === 1 ? 'festival' : 'festivals'],
    [review.cityCount, review.cityCount === 1 ? 'city' : 'cities'], [review.countries.length, review.countries.length === 1 ? 'country' : 'countries'],
  ]
  const chip = on => ({ flex: '0 0 auto', minHeight: 40, padding: '0 14px', borderRadius: 99, border: `1px solid ${on ? 'var(--accent)' : '#2e2e50'}`, background: on ? 'var(--accent)' : 'none', color: on ? '#0c0c14' : '#c4c2f0', fontWeight: on ? 700 : 400, cursor: 'pointer', fontSize: 13 })
  return (
    <div style={{ padding: '4px 0 40px' }}>
      <div role="group" aria-label="Year" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, scrollbarWidth: 'none' }}>
        {years.map(y => <button key={y} type="button" aria-pressed={period === y} onClick={() => setPeriod(y)} style={chip(period === y)}>{y}</button>)}
        {years.length > 0 && <button type="button" aria-pressed={period === 'all'} onClick={() => setPeriod('all')} style={chip(period === 'all')}>All time</button>}
      </div>
      {years.length === 0
        ? <p style={{ color: '#9491b8', fontSize: 13 }}>Log a show you attended and your year in review appears here.</p>
        : <>
          <section style={{ margin: '12px 0', padding: '16px', borderRadius: 16, background: colourFor(0).bg, color: colourFor(0).fg }}>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase' }}>{review.period === 'all' ? 'Your whole story' : 'Your year in shows'}</div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 44, lineHeight: 1.1 }}>{review.label}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, margin: '12px 0' }}>
              {facts.map(([value, label]) => <div key={label} style={{ textAlign: 'center' }}><div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 24 }}>{value}</div><div style={{ fontSize: 11, opacity: 0.9 }}>{label}</div></div>)}
            </div>
            <button type="button" onClick={() => setOpen(true)} disabled={review.shows === 0} style={{ minHeight: 48, width: '100%', borderRadius: 12, border: 0, background: colourFor(0).fg, color: colourFor(0).bg, fontWeight: 800, fontSize: 16, cursor: review.shows === 0 ? 'default' : 'pointer', opacity: review.shows === 0 ? 0.5 : 1 }}>Play your {review.period === 'all' ? 'story' : 'year'}</button>
          </section>
          {review.shows === 0 && <p style={{ color: '#9491b8', fontSize: 13 }}>No shows logged for {review.label} yet.</p>}
        </>}
      {open && <Story review={review} onClose={() => setOpen(false)} onNotify={onNotify} />}
    </div>
  )
}
