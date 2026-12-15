import { useEffect, useMemo, useRef, useState } from 'react'
import { reviewFor, reviewYears, reviewSlides } from '../lib/yearReview'
import { drawReviewImage, shareCanvas } from '../lib/shareImage'
import { localDay } from '../hooks/useMilestones'

const niceDate = iso => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
const big = { fontFamily: "'Syne', sans-serif", fontWeight: 800, color: '#e2e0ff', lineHeight: 1.1, overflowWrap: 'anywhere' }
const small = { fontSize: 12, color: '#9491b8', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em' }

function List({ rows }) {
  return <ol style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
    {rows.map((r, i) => <li key={r.name} className="review-row" style={{ ...big, fontSize: 20, animationDelay: `${i * 0.12}s` }}>{i + 1}. {r.name}{r.count > 1 ? <span style={{ color: 'var(--accent)', fontSize: 15 }}> ×{r.count}</span> : null}</li>)}
  </ol>
}

// * Wrapped-style slides for one year. A page inside Stats (not a full-screen overlay):
// * Back/Next buttons and dots, swipe-free so it works with a keyboard and screen readers.
export default function YearReview({ concerts, settings = {}, onBack, onNotify = () => {} }) {
  const today = localDay()
  const ratingMax = settings.ratingSystem || 5
  const years = useMemo(() => reviewYears(concerts, today), [concerts, today])
  const [year, setYear] = useState(years[0] || new Date().getFullYear())
  const [index, setIndex] = useState(0)
  const heading = useRef(null)
  const review = useMemo(() => reviewFor(concerts, year, { today, ratingMax }), [concerts, year, today, ratingMax])
  const slides = reviewSlides(review)
  const slide = slides[Math.min(index, slides.length - 1)]
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { setIndex(0) }, [year])

  const share = async () => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a78bfa'
    const result = await shareCanvas(drawReviewImage(review, accent), `settracker-${review.year}.png`)
    if (result === 'downloaded') onNotify('Image downloaded')
    else if (result === 'failed') onNotify('Could not create image', 'error')
  }

  const body = {
    intro: <><div style={small}>Your year in shows</div><div className="review-pop" style={{ ...big, fontSize: 64, margin: '8px 0' }}>{review.year}</div><div style={{ color: '#c4c2f0', fontSize: 14 }}>{review.shows === 0 ? 'No shows logged this year yet.' : 'Here is how it went.'}</div></>,
    count: <><div style={small}>You went to</div><div className="review-pop" style={{ ...big, fontSize: 72, margin: '4px 0' }}>{review.shows}</div><div style={{ ...big, fontSize: 20 }}>show{review.shows === 1 ? '' : 's'}</div><div style={{ color: '#9491b8', fontSize: 13, marginTop: 10, lineHeight: 1.6 }}>{review.concerts} concert{review.concerts === 1 ? '' : 's'}, {review.festivals} festival{review.festivals === 1 ? '' : 's'}{review.newArtists ? `, ${review.newArtists} new artist${review.newArtists === 1 ? '' : 's'}` : ''}{review.busiestMonth ? `. Busiest month: ${review.busiestMonth.name} (${review.busiestMonth.count}).` : '.'}</div></>,
    artists: <><div style={small}>Top artists</div><List rows={review.topArtists} /></>,
    mostSeen: review.mostSeen && <><div style={small}>Most seen act</div><div className="review-pop" style={{ ...big, fontSize: 34, margin: '8px 0' }}>{review.mostSeen.name}</div><div style={{ color: '#c4c2f0', fontSize: 14 }}>{review.mostSeen.count} times this year</div></>,
    venues: <><div style={small}>Top venues</div><List rows={review.topVenues} /></>,
    places: <><div style={small}>Places</div>{review.topCities.length > 0 && <List rows={review.topCities} />}{review.countries.length > 0 && <div style={{ color: '#9491b8', fontSize: 13, marginTop: 12 }}>{review.countries.length} countr{review.countries.length === 1 ? 'y' : 'ies'}: {review.countries.slice(0, 6).join(', ')}</div>}</>,
    best: review.best && <><div style={small}>Best-rated show</div><div className="review-pop" style={{ ...big, fontSize: 30, margin: '8px 0' }}>{review.best.artist}</div><div style={{ color: 'var(--accent)', fontSize: 22 }} aria-label={`${review.best.rating} out of ${review.best.ratingMax}`}>{'★'.repeat(Math.min(10, review.best.rating))}</div><div style={{ color: '#9491b8', fontSize: 13, marginTop: 6 }}>{niceDate(review.best.date)}{review.best.venue ? ` · ${review.best.venue}` : ''}</div></>,
    outro: <><div style={small}>That was {review.year}</div><div style={{ ...big, fontSize: 24, margin: '10px 0' }}>Here is to more good nights.</div>{review.shows > 0 && <button type="button" onClick={share} style={{ minHeight: 44, padding: '8px 16px', background: 'var(--accent-strong)', border: 0, borderRadius: 10, color: '#0c0c14', fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>Share as image</button>}</>,
  }[slide.id]

  return (
    <div style={{ padding: '4px 0 40px' }}>
      <button type="button" onClick={onBack} style={{ minHeight: 44, background: 'none', border: 0, padding: '0 8px 0 0', color: 'var(--accent)', fontSize: 13, cursor: 'pointer' }}><span aria-hidden="true">←</span> Back to Stats</button>
      <h2 ref={heading} tabIndex={-1} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>Year in review</h2>
      {years.length > 1 && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#9491b8', marginBottom: 10 }}>Year
          <select value={year} onChange={e => setYear(Number(e.target.value))} style={{ minHeight: 44, background: '#13131f', color: '#c4c2f0', border: '1px solid #2e2e50', borderRadius: 8, padding: '0 10px', fontSize: 16 }}>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      )}
      <div role="group" aria-roledescription="slide" aria-label={`Slide ${index + 1} of ${slides.length}`} style={{ minHeight: 280, boxSizing: 'border-box', padding: '22px 18px', background: 'linear-gradient(135deg, #1d1a36, #13131f)', border: '1px solid #3a3466', borderRadius: 16 }}>
        <div key={`${year}-${slide.id}`} className="review-slide" aria-live="polite">{body}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
        <button type="button" disabled={index === 0} onClick={() => setIndex(i => Math.max(0, i - 1))} style={{ minHeight: 44, minWidth: 88, background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: '#c4c2f0', cursor: 'pointer', opacity: index === 0 ? 0.4 : 1 }}>Back</button>
        <div aria-hidden="true" style={{ display: 'flex', gap: 6 }}>{slides.map((s, i) => <span key={s.id} style={{ width: i === index ? 16 : 6, height: 6, borderRadius: 99, background: i === index ? 'var(--accent)' : '#2e2e4a' }} />)}</div>
        <button type="button" disabled={index >= slides.length - 1} onClick={() => setIndex(i => Math.min(slides.length - 1, i + 1))} style={{ minHeight: 44, minWidth: 88, background: 'var(--accent)', border: 0, borderRadius: 10, color: '#0c0c14', fontWeight: 700, cursor: 'pointer', opacity: index >= slides.length - 1 ? 0.4 : 1 }}>Next</button>
      </div>
    </div>
  )
}

// * Entry card for Stats > Summary.
export function YearReviewCard({ concerts, onOpen }) {
  const years = useMemo(() => reviewYears(concerts, localDay()), [concerts])
  if (years.length === 0) return null
  return (
    <button type="button" onClick={onOpen} style={{ display: 'block', width: '100%', boxSizing: 'border-box', textAlign: 'left', minHeight: 44, marginBottom: 12, padding: '10px 12px', background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>
      <span aria-hidden="true">🎞️ </span><strong style={{ fontFamily: "'Syne', sans-serif", color: '#e2e0ff' }}>Your {years[0]} in review</strong> <span style={{ color: '#9491b8' }}>→</span>
    </button>
  )
}
