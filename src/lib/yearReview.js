// * "Year in review": everything is worked out from the shows on every visit; nothing is
// * stored. Only attended shows count (see attendedShows): no wishlist, no future,
// * no cancelled, no undated, duplicates once.
import { attendedShows } from './milestones.js'

const key = v => String(v || '').trim().toLowerCase()
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function ranked(shows, pick, limit = 3) {
  const counts = new Map()
  for (const c of shows) {
    const raw = pick(c)
    const k = key(raw)
    if (!k) continue
    const entry = counts.get(k) || { name: String(raw).trim(), count: 0 }
    entry.count += 1
    counts.set(k, entry)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit)
}

// * Years that have at least one attended show, newest first.
export function reviewYears(concerts, today) {
  return [...new Set(attendedShows(concerts, today).map(c => Number(c.date.slice(0, 4))))].sort((a, b) => b - a)
}

export function reviewFor(concerts, year, { today, ratingMax = 5 } = {}) {
  const all = attendedShows(concerts, today)
  const shows = all.filter(c => c.date.startsWith(String(year)))
  const before = new Set(all.filter(c => c.date.slice(0, 4) < String(year)).map(c => key(c.artist)).filter(Boolean))
  const concertShows = shows.filter(c => c.type !== 'festival')
  const topArtists = ranked(concertShows, c => c.artist)
  const rated = shows.filter(c => Number(c.rating) > 0)
  const best = [...rated].sort((a, b) => Number(b.rating) - Number(a.rating) || (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || a.date.localeCompare(b.date))[0] || null
  const months = new Array(12).fill(0)
  for (const c of shows) months[Number(c.date.slice(5, 7)) - 1] += 1
  const top = Math.max(0, ...months)
  const sorted = [...shows].sort((a, b) => a.date.localeCompare(b.date))
  return {
    year: Number(year),
    shows: shows.length,
    concerts: concertShows.length,
    festivals: shows.length - concertShows.length,
    newArtists: new Set(concertShows.map(c => key(c.artist)).filter(k => k && !before.has(k))).size,
    topArtists,
    mostSeen: topArtists[0] && topArtists[0].count >= 2 ? topArtists[0] : null,
    topVenues: ranked(shows, c => c.venue),
    topCities: ranked(shows, c => c.city),
    countries: ranked(shows, c => c.country, 50).map(c => c.name),
    best: best ? { artist: best.artist, date: best.date, venue: best.venue || '', rating: Number(best.rating), ratingMax: Number(ratingMax) || 5 } : null,
    first: sorted[0] ? { artist: sorted[0].artist, date: sorted[0].date } : null,
    last: sorted.at(-1) ? { artist: sorted.at(-1).artist, date: sorted.at(-1).date } : null,
    busiestMonth: top > 0 ? { name: MONTHS[months.indexOf(top)], count: top } : null,
  }
}

// * The slides to show for a review, skipping the ones with nothing to say.
export function reviewSlides(review) {
  const slides = [{ id: 'intro' }, { id: 'count' }]
  if (review.topArtists.length) slides.push({ id: 'artists' })
  if (review.mostSeen) slides.push({ id: 'mostSeen' })
  if (review.topVenues.length) slides.push({ id: 'venues' })
  if (review.topCities.length || review.countries.length) slides.push({ id: 'places' })
  if (review.best) slides.push({ id: 'best' })
  slides.push({ id: 'outro' })
  return slides
}
