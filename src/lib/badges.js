// * Badges are derived from the shows every time; nothing about progress is stored.
// * Only the "already celebrated" keys live locally (see lib/milestones.js).
// *
// * Fair-play rules for every badge:
// *  - only attended shows count: not wishlist, not future, not today, not cancelled,
// *    with a real date, and the same show entered twice counts once;
// *  - shows without a date never count (they could not be placed in time);
// *  - nothing depends on money, so a badge never asks you to spend more.
import { attendedShows } from './milestones.js'

const key = v => String(v || '').trim().toLowerCase()
const dayNumber = iso => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : null
}

// * The days a show covers: a multi-day festival covers every day from start to end.
function coveredDays(show) {
  const start = dayNumber(show.date)
  if (start == null) return []
  const end = show.type === 'festival' ? dayNumber(show.endDate) : null
  const last = end != null && end >= start && end - start < 14 ? end : start
  return Array.from({ length: last - start + 1 }, (_, i) => start + i)
}

const distinct = (shows, pick) => new Set(shows.map(pick).filter(Boolean)).size
const countWhere = (shows, test) => shows.filter(test).length
const hasWords = v => typeof v === 'string' && v.trim().length > 0
const songCount = setlist => Array.isArray(setlist) ? setlist.length : 0

function longestYearRun(years) {
  const sorted = [...new Set(years)].sort((a, b) => a - b)
  let best = 0, run = 0
  sorted.forEach((y, i) => { run = i > 0 && y === sorted[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) })
  return best
}

// * The numbers behind the badges. Pure, so every rule can be tested.
export function badgeStats(concerts, { today, ratingMax = 5 } = {}) {
  const shows = attendedShows(concerts, today)
  const concertsOnly = shows.filter(c => c.type !== 'festival')
  const festivals = shows.filter(c => c.type === 'festival')
  const perArtist = new Map()
  for (const c of concertsOnly) if (key(c.artist)) perArtist.set(key(c.artist), (perArtist.get(key(c.artist)) || 0) + 1)
  const perYear = new Map()
  for (const c of shows) perYear.set(c.date.slice(0, 4), (perYear.get(c.date.slice(0, 4)) || 0) + 1)
  const dayCounts = new Map()
  for (const c of shows) for (const d of new Set(coveredDays(c))) dayCounts.set(d, (dayCounts.get(d) || 0) + 1)
  const days = [...dayCounts.keys()].sort((a, b) => a - b)
  const top = Number(ratingMax) || 5
  const friends = new Set()
  for (const c of shows) for (const f of Array.isArray(c.friends) ? c.friends : []) if (key(f)) friends.add(key(f))
  const wishlist = (Array.isArray(concerts) ? concerts : []).filter(c => c && c.wishlist && c.cancelled !== true)
  const upcoming = (Array.isArray(concerts) ? concerts : []).filter(c => c && !c.wishlist && c.cancelled !== true && typeof c.date === 'string' && c.date.slice(0, 10) >= today && /^\d{4}-\d{2}-\d{2}/.test(c.date))

  return {
    shows: shows.length,
    festivals: festivals.length,
    venues: distinct(shows, c => key(c.venue)),
    cities: distinct(shows, c => key(c.city) && `${key(c.city)}|${key(c.country)}`),
    countries: distinct(shows, c => key(c.country)),
    artists: perArtist.size,
    sameArtist: Math.max(0, ...perArtist.values()),
    rated: countWhere(shows, c => Number(c.rating) > 0),
    perfect: countWhere(shows, c => Number(c.rating) >= top),
    photos: countWhere(shows, c => hasWords(c.photo)),
    setlists: countWhere(shows, c => songCount(c.setlist) > 0),
    notes: countWhere(shows, c => hasWords(c.notes)),
    solo: countWhere(shows, c => c.solo === true),
    withFriends: countWhere(shows, c => Array.isArray(c.friends) && c.friends.length > 0),
    friends: friends.size,
    backToBack: days.some((d, i) => i > 0 && d === days[i - 1] + 1) ? 1 : 0,
    janOpener: countWhere(shows, c => /^\d{4}-01-0[1-7]/.test(c.date)) > 0 ? 1 : 0,
    busiestYear: Math.max(0, ...perYear.values()),
    yearRun: longestYearRun([...perYear.keys()].map(Number)),
    online: countWhere(shows, c => c.attendanceMode === 'online'),
    doubleHeader: [...dayCounts.values()].some(n => n >= 2) ? 1 : 0,
    wishlist: wishlist.length,
    upcoming: upcoming.length > 0 ? 1 : 0,
    leapDay: countWhere(shows, c => /^\d{4}-02-29/.test(c.date)) > 0 ? 1 : 0,
    genres: distinct(shows, c => key(c.genre)),
    longFestival: countWhere(festivals, c => coveredDays(c).length >= 3),
  }
}

export const TIER_NAMES = ['bronze', 'silver', 'gold']
export const BADGE_GROUPS = [
  { id: 'shows', label: 'Shows' },
  { id: 'places', label: 'Places' },
  { id: 'fans', label: 'Fans and friends' },
  { id: 'memories', label: 'Memories' },
  { id: 'extras', label: 'Extras' },
]

// * `tiers` are thresholds on the stat `metric`. One threshold = a plain earned/not-earned
// * badge; three = bronze, silver, gold. `hint` finishes "Earn it by…".
const one = n => [n]
export const BADGES = [
  { id: 'first-show', group: 'shows', name: 'First show', icon: '🎟️', metric: 'shows', tiers: one(1), hint: 'logging a show you attended' },
  { id: 'show-goer', group: 'shows', name: 'Show goer', icon: '🎶', metric: 'shows', tiers: [10, 50, 100], hint: 'attending shows (10, 50 and 100)', unit: 'shows' },
  { id: 'busy-year', group: 'shows', name: 'Busy year', icon: '📆', metric: 'busiestYear', tiers: [5, 10, 20], hint: 'attending many shows in one calendar year (5, 10, 20)', unit: 'in a year' },
  { id: 'every-year', group: 'shows', name: 'Every year', icon: '🔁', metric: 'yearRun', tiers: [3, 5, 10], hint: 'attending at least one show in each of several years in a row (3, 5, 10)', unit: 'years' },
  { id: 'first-festival', group: 'shows', name: 'First festival', icon: '🎪', metric: 'festivals', tiers: one(1), hint: 'attending a festival' },
  { id: 'festival-regular', group: 'shows', name: 'Festival regular', icon: '🏕️', metric: 'festivals', tiers: [3, 5, 10], hint: 'attending festivals (3, 5, 10)', unit: 'festivals' },
  { id: 'festival-marathon', group: 'shows', name: 'Festival marathon', icon: '🏃', metric: 'longFestival', tiers: one(1), hint: 'attending a festival that lasts 3 days or more' },
  { id: 'venue-explorer', group: 'places', name: 'Venue explorer', icon: '🏟️', metric: 'venues', tiers: [3, 10, 25], hint: 'seeing shows at different venues (3, 10, 25)', unit: 'venues' },
  { id: 'city-hopper', group: 'places', name: 'City hopper', icon: '🏙️', metric: 'cities', tiers: [3, 10, 25], hint: 'seeing shows in different cities (3, 10, 25)', unit: 'cities' },
  { id: 'passport', group: 'places', name: 'Passport stamps', icon: '🛂', metric: 'countries', tiers: [2, 5, 10], hint: 'seeing shows in different countries (2, 5, 10)', unit: 'countries' },
  { id: 'same-artist', group: 'fans', name: 'Same artist, again', icon: '💜', metric: 'sameArtist', tiers: [3, 5, 10], hint: 'seeing the same artist again and again (3, 5, 10 times)', unit: 'times' },
  { id: 'many-voices', group: 'fans', name: 'Many voices', icon: '🎤', metric: 'artists', tiers: [10, 50, 100], hint: 'seeing different artists (10, 50, 100)', unit: 'artists' },
  { id: 'genre-hopper', group: 'fans', name: 'Genre hopper', icon: '🎸', metric: 'genres', tiers: [3, 6, 10], hint: 'seeing shows in different genres (3, 6, 10)', unit: 'genres' },
  { id: 'flying-solo', group: 'fans', name: 'Flying solo', icon: '🧍', metric: 'solo', tiers: [1, 5, 10], hint: 'marking shows as solo (1, 5, 10)', unit: 'solo shows' },
  { id: 'better-together', group: 'fans', name: 'Better together', icon: '🤝', metric: 'withFriends', tiers: [1, 10, 25], hint: 'adding friends to shows (1, 10, 25)', unit: 'shows' },
  { id: 'crew', group: 'fans', name: 'Concert crew', icon: '👯', metric: 'friends', tiers: [3, 10, 20], hint: 'going with different friends (3, 10, 20)', unit: 'friends' },
  { id: 'critic', group: 'memories', name: 'Critic', icon: '⭐', metric: 'rated', tiers: [1, 10, 50], hint: 'rating your shows (1, 10, 50)', unit: 'ratings' },
  { id: 'perfect-score', group: 'memories', name: 'Perfect score', icon: '🌟', metric: 'perfect', tiers: one(1), hint: 'giving a show the top rating' },
  { id: 'photographer', group: 'memories', name: 'Photographer', icon: '📷', metric: 'photos', tiers: [1, 10, 25], hint: 'adding a photo to shows (1, 10, 25)', unit: 'photos' },
  { id: 'setlist-keeper', group: 'memories', name: 'Setlist keeper', icon: '📝', metric: 'setlists', tiers: [1, 10, 25], hint: 'saving the setlist of shows (1, 10, 25)', unit: 'setlists' },
  { id: 'storyteller', group: 'memories', name: 'Storyteller', icon: '📖', metric: 'notes', tiers: [1, 10, 25], hint: 'writing a note on shows (1, 10, 25)', unit: 'notes' },
  { id: 'back-to-back', group: 'extras', name: 'Back to back', icon: '🔥', metric: 'backToBack', tiers: one(1), hint: 'attending shows on two days in a row (a multi-day festival counts)' },
  { id: 'double-header', group: 'extras', name: 'Double header', icon: '✌️', metric: 'doubleHeader', tiers: one(1), hint: 'attending two shows on the same day' },
  { id: 'fresh-start', group: 'extras', name: 'Fresh start', icon: '🎆', metric: 'janOpener', tiers: one(1), hint: 'attending a show between 1 and 7 January' },
  { id: 'leap-day', group: 'extras', name: 'Leap day', icon: '🐸', metric: 'leapDay', tiers: one(1), hint: 'attending a show on 29 February' },
  { id: 'at-home', group: 'extras', name: 'Front row at home', icon: '🛋️', metric: 'online', tiers: one(1), hint: 'attending an online show' },
  { id: 'looking-ahead', group: 'extras', name: 'Looking ahead', icon: '🗓️', metric: 'upcoming', tiers: one(1), hint: 'having a show coming up' },
  { id: 'wishlist-dreamer', group: 'extras', name: 'Wishlist dreamer', icon: '💭', metric: 'wishlist', tiers: [3, 10, 25], hint: 'keeping shows on your wishlist (3, 10, 25)', unit: 'wishlist shows' },
]

// * Where the user stands on one badge.
export function evaluateBadge(badge, stats) {
  const value = stats[badge.metric] || 0
  const reached = badge.tiers.filter(t => value >= t).length
  const tier = reached === 0 ? null : badge.tiers.length === 1 ? 'earned' : TIER_NAMES[reached - 1]
  const next = reached < badge.tiers.length ? badge.tiers[reached] : null
  return { ...badge, value, tier, next, earned: reached > 0, complete: next == null, levels: reached }
}

export function evaluateBadges(concerts, options = {}) {
  const stats = badgeStats(concerts, options)
  const list = BADGES.map(b => evaluateBadge(b, stats))
  const keys = new Set()
  for (const b of list) for (let i = 0; i < b.levels; i++) keys.add(`${b.id}:${b.tiers.length === 1 ? 'earned' : TIER_NAMES[i]}`)
  return { stats, list, keys, earned: list.filter(b => b.earned).length, total: list.length }
}

// * The closest unfinished badge the user has started on: handy for a "next up" line.
export function nextUp(list) {
  const open = list.filter(b => b.next != null && b.value > 0)
  if (open.length === 0) return null
  return open.sort((a, b) => (b.value / b.next) - (a.value / a.next))[0]
}

export function describeKey(badgeKey) {
  const [id, tier] = badgeKey.split(':')
  const badge = BADGES.find(b => b.id === id)
  if (!badge) return badgeKey
  return tier && tier !== 'earned' ? `${badge.name} (${tier})` : badge.name
}
