// * "Year in review": everything is worked out from the shows on every visit; nothing is
// * stored. Only attended shows count (see attendedShows): no wishlist, no future,
// * no cancelled, no undated, duplicates once. A period is a year (2026) or 'all'.
import { attendedShows } from './milestones.js'
import { travelSummary } from './travel.js'

const key = v => String(v || '').trim().toLowerCase()
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const names = setlist => (Array.isArray(setlist) ? setlist : []).map(s => typeof s === 'string' ? s : s?.name).filter(v => typeof v === 'string' && v.trim())

function ranked(items, pick, limit = 3) {
  const counts = new Map()
  for (const c of items) {
    const raw = pick(c)
    const k = key(raw)
    if (!k) continue
    const entry = counts.get(k) || { name: String(raw).trim(), count: 0 }
    entry.count += 1
    counts.set(k, entry)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit)
}

function longestRun(numbers) {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b)
  let best = 0, run = 0
  sorted.forEach((n, i) => { run = i > 0 && n === sorted[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) })
  return best
}

// * Shows grouped by a field (city or country), the biggest group first. Shows without it are left out.
export function groupShows(shows, field) {
  const groups = new Map()
  for (const c of Array.isArray(shows) ? shows : []) {
    const raw = String(c?.[field] || '').trim(), k = key(raw)
    if (!k) continue
    const g = groups.get(k) || { name: raw, country: '', shows: [] }
    if (!g.country) g.country = String(c.country || '').trim()
    g.shows.push(c); groups.set(k, g)
  }
  return [...groups.values()].sort((a, b) => b.shows.length - a.shows.length || a.name.localeCompare(b.name))
}
export const newestFirst = shows => [...(Array.isArray(shows) ? shows : [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))
// * The show that cost the most (ticket and merch, as costOf counts it); none when nothing has a price.
export function priciestShow(shows, costOf) {
  let best = null, top = 0
  for (const c of Array.isArray(shows) ? shows : []) { const n = Number(costOf(c)); if (n > top) { top = n; best = c } }
  return best
}

// * The best show of a set: the highest rating (5 stars when there are any); if several share it, the one you
// * cried at; then an all-time favourite; otherwise the earliest date. Shows without a rating never win.
export const cried = c => !!c && (typeof c.criedSong === 'string' ? c.criedSong.trim().length > 0 : !!c.criedSong) || (Array.isArray(c?.tags) && c.tags.some(t => String(t).toLowerCase() === 'cried'))
export function bestShow(shows) {
  const rated = (Array.isArray(shows) ? shows : []).filter(c => c && Number(c.rating) > 0 && typeof c.date === 'string')
  return [...rated].sort((a, b) => Number(b.rating) - Number(a.rating) || (cried(b) ? 1 : 0) - (cried(a) ? 1 : 0) || (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || a.date.localeCompare(b.date))[0] || null
}
const hasPhoto = c => !!c && typeof c.photo === 'string' && c.photo.trim().length > 0
// * Up to six different show covers, best rated first, then oldest first.
export function coverPictures(shows, limit = 6) {
  const seen = new Set()
  return shows.filter(hasPhoto)
    .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || a.date.localeCompare(b.date))
    .filter(c => !seen.has(c.photo) && seen.add(c.photo))
    .slice(0, limit).map(c => ({ path: c.photo, artist: c.artist }))
}

// * Years that have at least one attended show, newest first.
export function reviewYears(concerts, today) {
  return [...new Set(attendedShows(concerts, today).map(c => Number(c.date.slice(0, 4))))].sort((a, b) => b - a)
}

export function reviewFor(concerts, period, { today, ratingMax = 5, venueInfo = {}, artistPhotos = {} } = {}) {
  const all = attendedShows(concerts, today)
  const isAll = period === 'all'
  const shows = isAll ? all : all.filter(c => c.date.startsWith(String(period)))
  const before = new Set(isAll ? [] : all.filter(c => c.date.slice(0, 4) < String(period)).map(c => key(c.artist)).filter(Boolean))
  const concertShows = shows.filter(c => c.type !== 'festival')
  const topArtists = ranked(concertShows, c => c.artist)
  const rated = shows.filter(c => Number(c.rating) > 0)
  const best = bestShow(shows)
  const months = new Array(12).fill(0)
  for (const c of shows) months[Number(c.date.slice(5, 7)) - 1] += 1
  const top = Math.max(0, ...months)
  const sorted = [...shows].sort((a, b) => a.date.localeCompare(b.date))
  const songCounts = new Map()
  for (const c of shows) for (const s of new Set(names(c.setlist).map(key))) {
    const e = songCounts.get(s) || { name: names(c.setlist).find(n => key(n) === s), count: 0 }
    e.count += 1; songCounts.set(s, e)
  }
  const topSongs = [...songCounts.values()].filter(s => s.count >= 2).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 3)
  const friendCounts = ranked(shows.flatMap(c => [...new Set((Array.isArray(c.friends) ? c.friends : []).map(f => String(f).trim()).filter(Boolean))].map(name => ({ name }))), c => c.name)
  const travel = travelSummary(shows, venueInfo, { today })
  const prices = shows.map(c => Number(c.ticketPrice)).filter(n => Number.isFinite(n) && n > 0)
  const monthRun = longestRun(shows.map(c => Number(c.date.slice(0, 4)) * 12 + Number(c.date.slice(5, 7))))
  const years = new Set(shows.map(c => c.date.slice(0, 4)))
  const ratingSum = rated.reduce((n, c) => n + Number(c.rating), 0)
  return {
    period: isAll ? 'all' : Number(period),
    label: isAll ? 'All time' : String(period),
    year: isAll ? null : Number(period),
    shows: shows.length,
    concerts: concertShows.length,
    festivals: shows.length - concertShows.length,
    newArtists: isAll ? 0 : new Set(concertShows.map(c => key(c.artist)).filter(k => k && !before.has(k))).size,
    artistCount: new Set(concertShows.map(c => key(c.artist)).filter(Boolean)).size,
    topArtists,
    mostSeen: topArtists[0] && topArtists[0].count >= 2 ? topArtists[0] : null,
    topVenues: ranked(shows, c => c.venue),
    mostSeenVenue: (() => { const v = ranked(shows, c => c.venue, 1)[0]; return v && v.count >= 2 ? v : null })(),
    topCities: ranked(shows, c => c.city),
    cityCount: new Set(shows.map(c => key(c.city)).filter(Boolean)).size,
    countries: ranked(shows, c => c.country, 50).map(c => c.name),
    km: travel.km,
    topSongs,
    topFriends: friendCounts,
    avgRating: rated.length ? Math.round((ratingSum / rated.length) * 10) / 10 : null,
    ratedCount: rated.length,
    ratingMax: Number(ratingMax) || 5,
    best: best ? { artist: best.artist, date: best.date, venue: best.venue || '', rating: Number(best.rating), ratingMax: Number(ratingMax) || 5 } : null,
    first: sorted[0] ? { artist: sorted[0].artist, date: sorted[0].date } : null,
    last: sorted.at(-1) ? { artist: sorted.at(-1).artist, date: sorted.at(-1).date } : null,
    busiestMonth: top > 0 ? { name: MONTHS[months.indexOf(top)], count: top } : null,
    monthRun,
    yearCount: years.size,
    spend: prices.length ? { total: Math.round(prices.reduce((n, p) => n + p, 0)), count: prices.length } : null,
    photos: shows.filter(c => typeof c.photo === 'string' && c.photo.trim()).length,
    // * Pictures for the slides: only photos that are already stored (show covers, artist photos).
    covers: coverPictures(shows),
    mostSeenPhoto: (() => {
      const name = topArtists[0] && topArtists[0].count >= 2 ? topArtists[0].name : null
      if (!name) return null
      const own = shows.find(c => key(c.artist) === key(name) && hasPhoto(c))
      if (own) return own.photo
      const stored = artistPhotos && typeof artistPhotos === 'object' ? artistPhotos[name] : null
      return typeof stored === 'string' && stored.trim() ? stored : null
    })(),
    bestPhoto: best && hasPhoto(best) ? best.photo : null,
  }
}

// * The slides to show for a review, skipping the ones with nothing to say.
export function reviewSlides(review) {
  const slides = [{ id: 'intro' }, { id: 'count' }]
  if (review.topArtists.length) slides.push({ id: 'artists' })
  if (review.mostSeen) slides.push({ id: 'mostSeen' })
  if (review.topVenues.length) slides.push({ id: 'venues' })
  if (review.cityCount || review.countries.length) slides.push({ id: 'places' })
  if (review.topSongs.length) slides.push({ id: 'songs' })
  if (review.topFriends.length) slides.push({ id: 'friends' })
  if (review.avgRating != null) slides.push({ id: 'rating' })
  if (review.busiestMonth) slides.push({ id: 'busiest' })
  if (review.first && review.last && review.shows > 1) slides.push({ id: 'firstLast' })
  if (review.spend) slides.push({ id: 'spend' })
  if (review.covers.length >= 1) slides.push({ id: 'faces' })
  slides.push({ id: 'outro' })
  return slides
}

const niceDate = iso => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
const times = n => (n > 1 ? `  ×${n}` : '')
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// * What each slide says, as plain data, so the screen and the share image tell the same
// * story. `art` names a flat drawing; `big` is the headline number or name.
export function slideContent(id, r) {
  const all = r.period === 'all'
  switch (id) {
    case 'intro': return { art: 'ticket', kicker: all ? 'Your whole story' : 'Your year in shows', big: r.label, lines: [r.shows === 0 ? 'No shows logged yet.' : 'Here is how it went.'] }
    case 'count': return { art: 'ticket', kicker: 'You went to', big: r.shows, bigIsNumber: true, suffix: r.shows === 1 ? 'show' : 'shows', lines: [`${plural(r.concerts, 'concert', 'concerts')}, ${plural(r.festivals, 'festival', 'festivals')}`, ...(r.newArtists ? [`${plural(r.newArtists, 'new artist', 'new artists')} discovered`] : []), ...(all && r.yearCount > 1 ? [`over ${r.yearCount} years`] : [])] }
    case 'artists': return { art: 'mic', kicker: 'Top artists', lines: r.topArtists.map((a, i) => `${i + 1}. ${a.name}${times(a.count)}`) }
    case 'mostSeen': return { art: 'heart', kicker: 'Most seen act', big: r.mostSeen.name, lines: [`${r.mostSeen.count} times${all ? '' : ' this year'}`], photos: r.mostSeenPhoto ? [r.mostSeenPhoto] : [], cover: true }
    case 'venues': return { art: 'pin', kicker: 'Top venues', lines: r.topVenues.map((v, i) => `${i + 1}. ${v.name}${times(v.count)}`) }
    case 'places': return { art: 'pin', kicker: 'Places', big: r.cityCount, bigIsNumber: true, suffix: r.cityCount === 1 ? 'city' : 'cities', lines: [...(r.countries.length ? [`${plural(r.countries.length, 'country', 'countries')}: ${r.countries.slice(0, 5).join(', ')}`] : []), ...(r.km > 0 ? [`About ${r.km.toLocaleString('en-GB')} km between your venues`] : [])] }
    case 'songs': return { art: 'note', kicker: 'Songs you heard live again and again', lines: r.topSongs.map((s, i) => `${i + 1}. ${s.name}${times(s.count)}`) }
    case 'friends': return { art: 'people', kicker: 'Out with', lines: r.topFriends.map((f, i) => `${i + 1}. ${f.name}${times(f.count)}`) }
    case 'rating': return { art: 'star', kicker: 'Your ratings', big: r.avgRating, bigIsNumber: true, suffix: `on average, out of ${r.ratingMax}`, lines: [plural(r.ratedCount, 'show rated', 'shows rated'), ...(r.best ? [`Best: ${r.best.artist} (${r.best.rating}/${r.best.ratingMax})`] : [])], photos: r.bestPhoto ? [r.bestPhoto] : [], cover: true }
    case 'faces': return { art: 'heart', kicker: all ? 'Your story in pictures' : 'Your year in pictures', lines: [plural(r.covers.length, 'cover', 'covers') + ' from your shows'], photos: r.covers.slice(0, 4).map(c => c.path), grid: true, tiles: 4 }
    case 'busiest': return { art: 'calendar', kicker: all ? 'Your busiest month of the year' : 'Busiest month', big: r.busiestMonth.name, lines: [plural(r.busiestMonth.count, 'show', 'shows'), ...(r.monthRun > 1 ? [`${r.monthRun} months in a row with a show`] : [])] }
    case 'firstLast': return { art: 'calendar', kicker: all ? 'First and latest' : 'First and last', lines: [`First: ${r.first.artist}, ${niceDate(r.first.date)}${all ? ` ${r.first.date.slice(0, 4)}` : ''}`, `${all ? 'Latest' : 'Last'}: ${r.last.artist}, ${niceDate(r.last.date)}${all ? ` ${r.last.date.slice(0, 4)}` : ''}`] }
    case 'spend': return { art: 'ticket', kicker: 'Spent on tickets', big: r.spend.total, bigIsNumber: true, suffix: '', lines: [`from the prices you saved for ${plural(r.spend.count, 'show', 'shows')}`] }
    default: return { art: 'heart', kicker: all ? 'That is your story so far' : `That was ${r.label}`, big: 'Here is to more good nights.', lines: [] }
  }
}

// * Bright but plain slide colours, each with a readable text colour.
export const SLIDE_COLOURS = [
  { bg: '#d9482b', fg: '#ffffff' }, { bg: '#f4b73f', fg: '#2a1d05' }, { bg: '#1f7a6a', fg: '#ffffff' },
  { bg: '#6f4698', fg: '#ffffff' }, { bg: '#2f6fb0', fg: '#ffffff' }, { bg: '#c2365f', fg: '#ffffff' },
]
export const colourFor = index => SLIDE_COLOURS[index % SLIDE_COLOURS.length]
