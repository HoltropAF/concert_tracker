// * Badges are derived from the shows every time; nothing about progress is stored.
// * Only the "already celebrated" keys live locally (see lib/milestones.js), and the
// * three pinned showcase badges live in the settings.
// *
// * Fair-play rules for every badge:
// *  - only attended shows count: not wishlist, not future, not today, not cancelled,
// *    with a real date, and the same show entered twice counts once;
// *  - shows without a date never count (they could not be placed in time);
// *  - nothing depends on money, so a badge never asks you to spend more;
// *  - a rule that needs data the app does not have (for example a home address)
// *    does not exist.
import { endedToday } from './showOver.js'
import { attendedShows } from './milestones.js'
import { travelSummary } from './travel.js'
import { validCoordinates } from './venueCoordinates.js'
import { festivalBadgeStats } from './festivals.js'

const key = v => String(v || '').trim().toLowerCase()
const has = v => typeof v === 'string' && v.trim().length > 0
const list = v => Array.isArray(v) ? v : []
const names = setlist => list(setlist).map(s => typeof s === 'string' ? s : s?.name).filter(has)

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

function parts(show) {
  const [y, m, d] = show.date.slice(0, 10).split('-').map(Number)
  return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), dn: dayNumber(show.date) }
}

const distinct = (items, pick) => new Set(items.map(pick).filter(Boolean)).size
const countWhere = (items, test) => items.filter(test).length
const maxOf = values => Math.max(0, ...values)
function maxCount(items, pick) {
  const counts = new Map()
  for (const item of items) { const k = pick(item); if (k) counts.set(k, (counts.get(k) || 0) + 1) }
  return maxOf(counts.values())
}
function longestRun(numbers) {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b)
  let best = 0, run = 0
  sorted.forEach((n, i) => { run = i > 0 && n === sorted[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) })
  return best
}

const isPalindrome = s => s.length > 1 && s === [...s].reverse().join('')

// * The numbers behind the badges. Pure, so every rule can be tested.
// * `extras` carries what does not come from the shows: venue positions, the default
// * country, the birthday and a few local flags (easter eggs, backups, install...).
export function badgeStats(concerts, { today, ratingMax = 5, venueInfo = {}, defaultCountry = '', birthday = null, flags = {}, festivalExtras = {} } = {}) {
  const shows = attendedShows(concerts, today).map(c => ({ ...c, _p: parts(c) }))
  const concertsOnly = shows.filter(c => c.type !== 'festival')
  const festivals = shows.filter(c => c.type === 'festival')
  const top = Number(ratingMax) || 5
  const byDate = [...shows].sort((a, b) => a.date.localeCompare(b.date))
  const years = shows.map(c => c._p.y)
  const monthIndex = shows.map(c => c._p.y * 12 + c._p.m)
  const allDays = new Map()
  for (const c of shows) for (const d of new Set(coveredDays(c))) allDays.set(d, (allDays.get(d) || 0) + 1)
  const days = [...allDays.keys()].sort((a, b) => a - b)
  const showDayNumbers = shows.map(c => c._p.dn).sort((a, b) => a - b)
  const upcoming = list(concerts).filter(c => c && !c.wishlist && c.cancelled !== true && c.status !== 'cancelled' && typeof c.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(c.date) && c.date.slice(0, 10) >= today && !endedToday(c, today))
  const wishlist = list(concerts).filter(c => c && c.wishlist && c.cancelled !== true)
  const home = key(defaultCountry)
  const abroad = home ? shows.filter(c => key(c.country) && key(c.country) !== home) : []
  const songLists = shows.map(c => names(c.setlist))
  const songCounts = new Map()
  for (const set of songLists) for (const s of new Set(set.map(key))) songCounts.set(s, (songCounts.get(s) || 0) + 1)
  const friendNames = c => list(c.friends).map(key).filter(Boolean)
  const friendsFirstYear = new Map()
  for (const c of byDate) for (const f of friendNames(c)) if (!friendsFirstYear.has(f)) friendsFirstYear.set(f, c._p.y)
  const artistsFirstYear = new Map()
  for (const c of [...concertsOnly].sort((a, b) => a.date.localeCompare(b.date))) { const a = key(c.artist); if (a && !artistsFirstYear.has(a)) artistsFirstYear.set(a, c._p.y) }
  const venuesFirstYear = new Map()
  for (const c of byDate) { const v = key(c.venue); if (v && !venuesFirstYear.has(v)) venuesFirstYear.set(v, c._p.y) }
  const perYearOf = map => { const per = new Map(); for (const y of map.values()) per.set(y, (per.get(y) || 0) + 1); return maxOf(per.values()) }
  const monthsByYear = new Map()
  for (const c of shows) { const set = monthsByYear.get(c._p.y) || new Set(); set.add(c._p.m); monthsByYear.set(c._p.y, set) }
  const first = byDate[0]
  const todayYear = Number(today.slice(0, 4))
  const yearsSince = first ? todayYear - first._p.y - (today.slice(5, 10) < first.date.slice(5, 10) ? 1 : 0) : 0
  const season = c => ({ 12: 'winter', 1: 'winter', 2: 'winter', 3: 'spring', 4: 'spring', 5: 'spring', 6: 'summer', 7: 'summer', 8: 'summer' }[c._p.m] || 'autumn')
  const seasons = new Set(shows.map(season))
  const on = (c, m, d) => c._p.m === m && c._p.d === d
  const travel = travelSummary(concerts, venueInfo, { today })
  const b = birthday && Number.isInteger(Number(birthday.month)) && Number.isInteger(Number(birthday.day)) ? { month: Number(birthday.month), day: Number(birthday.day) } : null
  const nearBirthday = c => {
    if (!b) return false
    const target = Date.UTC(c._p.y, b.month - 1, b.day) / 86400000
    return Math.abs(c._p.dn - target) <= 3
  }
  const ratingOf = c => Number(c.rating) || 0
  const bySetlistLength = songLists.map(s => s.length)
  const countries = shows.map(c => key(c.country))
  let borderCrosser = 0
  for (let i = 1; i < byDate.length; i++) {
    const a = key(byDate[i - 1].country), c = key(byDate[i].country)
    if (a && c && a !== c) borderCrosser = 1
  }
  let hatTrick = 0
  for (let i = 2; i < byDate.length; i++) if ([0, 1, 2].every(k => ratingOf(byDate[i - k]) >= top)) hatTrick = 1
  const goldenYear = [...new Set(years)].some(y => {
    const ofYear = shows.filter(c => c._p.y === y && ratingOf(c) > 0)
    return ofYear.length >= 5 && ofYear.every(c => ratingOf(c) >= top - 1)
  }) ? 1 : 0
  const weekendWarrior = days.some(d => [5, 6, 0].every((dow, i) => allDays.has(d + i) && new Date((d + i) * 86400000).getUTCDay() === dow)) ? 1 : 0
  const weekWindow = (() => { let best = 0; showDayNumbers.forEach((d, i) => { best = Math.max(best, showDayNumbers.filter(x => x >= d && x <= d + 6).length) }); return best })()
  const genreCount = maxCount(shows, c => key(c.genre))
  const mapMakers = distinct(shows, c => { const info = venueInfo?.[c.venue]; return info && validCoordinates(Number(info.lat), Number(info.lng)) ? key(c.venue) : null })

  return {
    // shows
    shows: shows.length, festivals: festivals.length,
    busiestYear: maxCount(shows, c => String(c._p.y)),
    busiestMonth: maxCount(shows, c => `${c._p.y}-${c._p.m}`),
    monthsInYear: maxOf([...monthsByYear.values()].map(s => s.size)),
    yearsSinceFirst: yearsSince,
    midweek: countWhere(shows, c => c._p.dow >= 1 && c._p.dow <= 4),
    weekender: countWhere(shows, c => [5, 6, 0].includes(c._p.dow)),
    // streaks and dates
    yearRun: longestRun(years), monthRun: longestRun(monthIndex), weekWindow,
    backToBack: days.some((d, i) => i > 0 && d === days[i - 1] + 1) ? 1 : 0,
    weekendWarrior,
    doubleHeader: [...allDays.values()].some(n => n >= 2) ? 1 : 0,
    anniversary: first ? (countWhere(shows, c => c._p.y > first._p.y && c._p.m === first._p.m && c._p.d === first._p.d) > 0 ? 1 : 0) : 0,
    freshStart: countWhere(shows, c => c._p.m === 1 && c._p.d <= 7) > 0 ? 1 : 0,
    leapDay: countWhere(shows, c => on(c, 2, 29)) > 0 ? 1 : 0,
    newYearsEve: countWhere(shows, c => on(c, 12, 31)) > 0 ? 1 : 0,
    friday13: countWhere(shows, c => c._p.d === 13 && c._p.dow === 5) > 0 ? 1 : 0,
    birthdayWeek: countWhere(shows, nearBirthday) > 0 ? 1 : 0,
    // seasons
    winter: countWhere(shows, c => season(c) === 'winter'), spring: countWhere(shows, c => season(c) === 'spring'),
    summer: countWhere(shows, c => season(c) === 'summer'), autumn: countWhere(shows, c => season(c) === 'autumn'),
    allSeasons: seasons.size === 4 ? 1 : 0,
    kingsNight: countWhere(shows, c => on(c, 4, 27)) > 0 ? 1 : 0,
    sinterklaasShow: countWhere(shows, c => on(c, 12, 5)) > 0 ? 1 : 0,
    halloweenNight: countWhere(shows, c => on(c, 10, 31)) > 0 ? 1 : 0,
    valentineShow: countWhere(shows, c => on(c, 2, 14)) > 0 ? 1 : 0,
    christmasShow: countWhere(shows, c => c._p.m === 12 && c._p.d >= 24 && c._p.d <= 26) > 0 ? 1 : 0,
    // festivals
    lineupActs: festivals.reduce((n, c) => n + list(c.acts).length, 0),
    festivalYears: distinct(festivals, c => String(c._p.y)),
    summerFest: countWhere(festivals, c => c._p.m >= 6 && c._p.m <= 8) > 0 ? 1 : 0,
    festivalAbroad: home ? (countWhere(festivals, c => key(c.country) && key(c.country) !== home) > 0 ? 1 : 0) : 0,
    ...festivalBadgeStats(concerts, festivalExtras, { today }),
    festivalDays: festivals.reduce((n, c) => n + coveredDays(c).length, 0),
    longFestival: countWhere(festivals, c => coveredDays(c).length >= 3),
    // artists
    artists: distinct(concertsOnly, c => key(c.artist)),
    sameArtist: maxCount(concertsOnly, c => key(c.artist)),
    artistsTwice: [...new Map(concertsOnly.filter(c => key(c.artist)).reduce((m, c) => m.set(key(c.artist), (m.get(key(c.artist)) || 0) + 1), new Map())).values()].filter(n => n >= 2).length,
    newArtistsYear: perYearOf(artistsFirstYear),
    supportSeen: countWhere(shows, c => c.seenAs === 'Support' || c.seenAs === 'Guest'),
    genres: distinct(shows, c => key(c.genre)), subgenres: distinct(shows, c => key(c.subgenre)),
    languages: new Set(shows.flatMap(c => (Array.isArray(c.language) ? c.language : [c.language]).map(key)).filter(Boolean)).size,
    loyalYears: (() => { const per = new Map(); for (const c of concertsOnly) { const a = key(c.artist); if (!a) continue; const s = per.get(a) || new Set(); s.add(c._p.y); per.set(a, s) } return maxOf([...per.values()].map(s => s.size)) })(),
    genreFan: genreCount,
    // venues, cities, travel
    venues: distinct(shows, c => key(c.venue)),
    cities: distinct(shows, c => key(c.city) && `${key(c.city)}|${key(c.country)}`),
    countries: new Set(countries.filter(Boolean)).size,
    homeVenue: maxCount(shows, c => key(c.venue)),
    cityHome: maxCount(shows, c => key(c.city) && `${key(c.city)}|${key(c.country)}`),
    smallVenue: countWhere(shows, c => key(c.venueSize) === 'small'),
    bigVenue: countWhere(shows, c => ['arena', 'stadium'].includes(key(c.venueSize))),
    venueSizes: distinct(shows, c => key(c.venueSize)),
    newVenuesYear: perYearOf(venuesFirstYear),
    km: travel.km, farHop: travel.farthest,
    abroad: abroad.length, borderCrosser,
    online: countWhere(shows, c => c.attendanceMode === 'online'),
    // songs
    setlists: countWhere(songLists, s => s.length > 0),
    songsLogged: songLists.reduce((n, s) => n + s.length, 0),
    uniqueSongs: songCounts.size,
    songRepeat: maxOf(songCounts.values()),
    longSet: maxOf(bySetlistLength),
    singalong: countWhere(bySetlistLength, n => n >= 20),
    // ratings, notes, memories
    rated: countWhere(shows, c => ratingOf(c) > 0),
    perfect: countWhere(shows, c => ratingOf(c) >= top),
    notes: countWhere(shows, c => has(c.notes)),
    photos: countWhere(shows, c => has(c.photo)),
    favourites: countWhere(shows, c => c.favorite === true),
    cried: countWhere(shows, c => list(c.tags).includes('Cried')),
    tagged: countWhere(shows, c => list(c.tags).length > 0),
    fullMemory: countWhere(shows, c => ratingOf(c) > 0 && has(c.photo) && has(c.notes) && names(c.setlist).length > 0),
    fairJudge: distinct(shows, c => ratingOf(c) > 0 ? String(ratingOf(c)) : null),
    // friends
    withFriends: countWhere(shows, c => friendNames(c).length > 0),
    friends: new Set(shows.flatMap(friendNames)).size,
    bestFriend: maxOf([...shows.reduce((m, c) => { for (const f of new Set(friendNames(c))) m.set(f, (m.get(f) || 0) + 1); return m }, new Map()).values()]),
    solo: countWhere(shows, c => c.solo === true),
    groupNight: countWhere(shows, c => friendNames(c).length >= 4),
    plusOne: countWhere(shows, c => friendNames(c).length === 1),
    festivalFriends: countWhere(festivals, c => friendNames(c).length > 0),
    newFriendsYear: perYearOf(friendsFirstYear),
    // collector
    wishlist: wishlist.length, upcoming: upcoming.length, mapMaker: mapMakers,
    safetyNet: flags.backup ? 1 : 0, profileComplete: flags.profile ? 1 : 0, spotify: flags.spotify ? 1 : 0, installed: flags.installed ? 1 : 0,
    // secrets
    eggVersion: flags.eggVersion ? 1 : 0, eggKonami: flags.eggKonami ? 1 : 0, eggLogo: flags.eggLogo ? 1 : 0, eggEaster: flags.eggEaster ? 1 : 0,
    trials: flags.trials || 0,
    partyPlanner: b ? 1 : 0,
    tripleDigits: shows.length >= 100 ? 1 : 0,
    nightOwl: countWhere(shows, c => /^\d{2}:\d{2}$/.test(c.showTime || '') && c.showTime >= '23:00') > 0 ? 1 : 0,
    earlyBird: countWhere(shows, c => /^\d{2}:\d{2}$/.test(c.showTime || '') && c.showTime < '14:00') > 0 ? 1 : 0,
    palindrome: countWhere(shows, c => isPalindrome(c.date.slice(0, 10).replace(/-/g, ''))) > 0 ? 1 : 0,
    hatTrick, goldenYear,
  }
}

export const TIER_NAMES = { 3: ['bronze', 'silver', 'gold'], 5: ['bronze', 'silver', 'gold', 'platinum', 'diamond'] }
export const tierNamesFor = count => TIER_NAMES[count] || []

export const BADGE_GROUPS = [
  { id: 'shows', label: 'Shows' },
  { id: 'festivals', label: 'Festivals' },
  { id: 'artists', label: 'Artists' },
  { id: 'venues', label: 'Venues & cities' },
  { id: 'travel', label: 'Travel' },
  { id: 'songs', label: 'Songs & setlists' },
  { id: 'ratings', label: 'Ratings & notes' },
  { id: 'friends', label: 'Friends' },
  { id: 'streaks', label: 'Streaks & dates' },
  { id: 'collector', label: 'Collector' },
  { id: 'seasonal', label: 'Seasonal' },
  { id: 'secret', label: 'Secret' },
]

// * XP for each tier you reach, by rarity; higher tiers are worth more.
export const RARITY = { common: { label: 'Common', xp: 10 }, uncommon: { label: 'Uncommon', xp: 20 }, rare: { label: 'Rare', xp: 40 }, epic: { label: 'Epic', xp: 80 } }

const ladder = (id, group, name, icon, metric, tiers, hint, unit, rarity = 'common') => ({ id, group, name, icon, metric, tiers, hint, unit, rarity })
const flag = (id, group, name, icon, metric, hint, rarity = 'uncommon', secret = false) => ({ id, group, name, icon, metric, tiers: [1], hint, rarity, secret })
const T3 = (a, b, c) => [a, b, c]
const T5 = (a, b, c, d, e) => [a, b, c, d, e]

export const BADGES = [
  // Shows
  flag('first-show', 'shows', 'First show', '🎟️', 'shows', 'logging a show you attended', 'common'),
  ladder('show-goer', 'shows', 'Show goer', '🎶', 'shows', T5(10, 25, 50, 100, 250), 'attending shows (10, 25, 50, 100, 250)', 'shows'),
  ladder('busy-year', 'shows', 'Busy year', '📆', 'busiestYear', T5(5, 10, 15, 20, 30), 'attending many shows in one calendar year (5, 10, 15, 20, 30)', 'in a year', 'uncommon'),
  ladder('busy-month', 'shows', 'Busy month', '🗓️', 'busiestMonth', T3(3, 5, 8), 'attending many shows in one month (3, 5, 8)', 'in a month', 'uncommon'),
  ladder('every-month', 'shows', 'Every month', '🔄', 'monthsInYear', T3(6, 9, 12), 'attending a show in many different months of one year (6, 9, 12)', 'months', 'rare'),
  ladder('long-haul', 'shows', 'Long haul', '🧭', 'yearsSinceFirst', T5(1, 5, 10, 15, 20), 'still logging years after your first show (1, 5, 10, 15, 20 years)', 'years', 'uncommon'),
  ladder('midweek', 'shows', 'Midweek magic', '🌙', 'midweek', T5(5, 15, 30, 50, 100), 'going out on a Monday to Thursday (5, 15, 30, 50, 100)', 'shows'),
  ladder('weekender', 'shows', 'Weekender', '🎉', 'weekender', T5(5, 15, 30, 50, 100), 'going out on a Friday, Saturday or Sunday (5, 15, 30, 50, 100)', 'shows'),
  // Festivals
  flag('first-festival', 'festivals', 'First festival', '🎪', 'festivals', 'attending a festival', 'common'),
  ladder('festival-regular', 'festivals', 'Festival regular', '🏕️', 'festivals', T5(3, 5, 10, 15, 25), 'attending festivals (3, 5, 10, 15, 25)', 'festivals', 'uncommon'),
  flag('festival-marathon', 'festivals', 'Festival marathon', '🏃', 'longFestival', 'attending a festival that lasts 3 days or more'),
  ladder('lineup-lover', 'festivals', 'Lineup lover', '🎸', 'lineupActs', T5(10, 25, 50, 100, 250), 'adding acts to the lineup of your festivals (10, 25, 50, 100, 250)', 'acts'),
  ladder('festival-years', 'festivals', 'Festival years', '📅', 'festivalYears', T5(2, 3, 5, 8, 10), 'attending a festival in different years (2, 3, 5, 8, 10)', 'years', 'uncommon'),
  flag('summer-fest', 'festivals', 'Summer festival', '☀️', 'summerFest', 'attending a festival between June and August'),
  flag('festival-abroad', 'festivals', 'Festival abroad', '🌍', 'festivalAbroad', 'attending a festival outside your default country (set it in Settings)', 'rare'),
  ladder('festival-streak', 'festivals', 'Festival streak', '🔁', 'festivalStreak', T5(2, 3, 5, 8, 10), 'going to the same festival in consecutive years (2, 3, 5, 8, 10)', 'years in a row', 'rare'),
  ladder('big-festival-day', 'festivals', 'Big festival day', '🎶', 'bigFestivalDay', T3(5, 10, 15), 'adding the acts you saw on one festival day (5, 10, 15)', 'acts', 'uncommon'),
  flag('festival-camper', 'festivals', 'Camper', '⛺', 'camper', 'marking a festival as one you camped at', 'common'),
  flag('festival-mud', 'festivals', 'Mud award', '🌧️', 'mudFestival', 'marking a festival as a muddy one', 'uncommon'),
  ladder('festival-days', 'festivals', 'Festival days', '🌅', 'festivalDays', T5(3, 10, 20, 40, 75), 'spending days at festivals (3, 10, 20, 40, 75)', 'days'),
  // Artists
  ladder('many-voices', 'artists', 'Many voices', '🎤', 'artists', T5(10, 25, 50, 100, 200), 'seeing different artists (10, 25, 50, 100, 200)', 'artists'),
  ladder('same-artist', 'artists', 'Same artist, again', '💜', 'sameArtist', T5(3, 5, 10, 15, 25), 'seeing the same artist again and again (3, 5, 10, 15, 25 times)', 'times', 'uncommon'),
  flag('encore', 'artists', 'Encore', '🔁', 'artistsTwice', 'seeing an artist for a second time', 'common'),
  ladder('repeat-fan', 'artists', 'Repeat fan', '🌟', 'artistsTwice', T5(3, 10, 25, 50, 100), 'seeing several artists more than once (3, 10, 25, 50, 100)', 'artists', 'uncommon'),
  ladder('new-artists-year', 'artists', 'Fresh ears', '👂', 'newArtistsYear', T3(5, 10, 20), 'seeing new artists in one year (5, 10, 20)', 'new artists', 'uncommon'),
  ladder('opening-act', 'artists', 'Opening act', '🎺', 'supportSeen', T5(1, 5, 10, 25, 50), 'seeing an artist as a support act or guest (1, 5, 10, 25, 50)', 'shows'),
  ladder('genre-hopper', 'artists', 'Genre hopper', '🎸', 'genres', T3(3, 6, 10), 'seeing shows in different genres (3, 6, 10)', 'genres'),
  ladder('subgenre-hopper', 'artists', 'Sound explorer', '🔊', 'subgenres', T3(5, 10, 20), 'seeing shows in different subgenres (5, 10, 20)', 'subgenres', 'uncommon'),
  ladder('language-hopper', 'artists', 'Many tongues', '🗣️', 'languages', T3(2, 4, 6), 'seeing artists who sing in different languages (2, 4, 6)', 'languages', 'rare'),
  ladder('loyal-years', 'artists', 'Loyal over the years', '⏳', 'loyalYears', T3(2, 3, 5), 'seeing the same artist in different years (2, 3, 5)', 'years', 'rare'),
  ladder('genre-fan', 'artists', 'Genre fan', '🎼', 'genreFan', T5(5, 10, 25, 50, 100), 'seeing many shows in your favourite genre (5, 10, 25, 50, 100)', 'shows'),
  // Venues and cities
  ladder('venue-explorer', 'venues', 'Venue explorer', '🏟️', 'venues', T5(3, 10, 25, 50, 100), 'seeing shows at different venues (3, 10, 25, 50, 100)', 'venues'),
  ladder('city-hopper', 'venues', 'City hopper', '🏙️', 'cities', T5(3, 10, 25, 50, 100), 'seeing shows in different cities (3, 10, 25, 50, 100)', 'cities', 'uncommon'),
  ladder('passport', 'venues', 'Passport stamps', '🛂', 'countries', T5(2, 5, 10, 15, 25), 'seeing shows in different countries (2, 5, 10, 15, 25)', 'countries', 'uncommon'),
  ladder('home-venue', 'venues', 'Home venue', '🏠', 'homeVenue', T5(3, 5, 10, 20, 40), 'going back to the same venue (3, 5, 10, 20, 40 times)', 'visits', 'uncommon'),
  ladder('home-city', 'venues', 'Home town', '🏡', 'cityHome', T5(5, 10, 25, 50, 100), 'seeing many shows in one city (5, 10, 25, 50, 100)', 'shows'),
  ladder('club-night', 'venues', 'Club night', '🍺', 'smallVenue', T5(1, 5, 10, 25, 50), 'seeing a show at a small venue (1, 5, 10, 25, 50)', 'shows'),
  ladder('big-night', 'venues', 'Big night', '🏟', 'bigVenue', T5(1, 5, 10, 25, 50), 'seeing a show in an arena or stadium (1, 5, 10, 25, 50)', 'shows'),
  ladder('every-size', 'venues', 'Every size', '📏', 'venueSizes', T3(2, 3, 5), 'seeing shows at venues of different sizes (2, 3, 5)', 'sizes', 'rare'),
  ladder('new-venues-year', 'venues', 'New rooms', '🚪', 'newVenuesYear', T3(3, 5, 10), 'visiting new venues in one year (3, 5, 10)', 'new venues', 'uncommon'),
  // Travel
  ladder('on-the-road', 'travel', 'On the road', '🚆', 'km', T5(250, 1000, 2500, 5000, 10000), 'travelling between your venues in a straight line (250, 1,000, 2,500, 5,000, 10,000 km)', 'km', 'uncommon'),
  ladder('far-hop', 'travel', 'Far hop', '✈️', 'farHop', T3(100, 500, 1000), 'a long journey from one show to the next (100, 500, 1,000 km)', 'km', 'rare'),
  ladder('abroad', 'travel', 'Abroad', '🌐', 'abroad', T5(1, 5, 15, 30, 50), 'seeing shows outside your default country (1, 5, 15, 30, 50; set it in Settings)', 'shows', 'uncommon'),
  flag('border-crosser', 'travel', 'Border crosser', '🛃', 'borderCrosser', 'going from a show in one country straight to a show in another', 'rare'),
  ladder('at-home', 'travel', 'Front row at home', '🛋️', 'online', T5(1, 5, 10, 25, 50), 'attending online shows (1, 5, 10, 25, 50)', 'shows'),
  // Songs and setlists
  ladder('setlist-keeper', 'songs', 'Setlist keeper', '📝', 'setlists', T5(1, 10, 25, 50, 100), 'saving the setlist of shows (1, 10, 25, 50, 100)', 'setlists'),
  ladder('songs-logged', 'songs', 'Song collector', '🎵', 'songsLogged', T5(50, 250, 500, 1000, 2500), 'logging songs heard live (50, 250, 500, 1,000, 2,500)', 'songs', 'uncommon'),
  ladder('unique-songs', 'songs', 'Different songs', '🎧', 'uniqueSongs', T5(25, 100, 250, 500, 1000), 'hearing different songs live (25, 100, 250, 500, 1,000)', 'songs', 'rare'),
  ladder('song-repeat', 'songs', 'Sing-along classic', '🔂', 'songRepeat', T3(3, 5, 10), 'hearing the same song live at different shows (3, 5, 10 times)', 'times', 'rare'),
  ladder('long-set', 'songs', 'Long set', '⏱️', 'longSet', T3(20, 30, 40), 'a show with a long setlist (20, 30, 40 songs)', 'songs', 'uncommon'),
  ladder('singalong', 'songs', 'Sing-along night', '🎙️', 'singalong', T5(1, 5, 10, 25, 50), 'shows with 20 or more songs logged (1, 5, 10, 25, 50)', 'shows'),
  // Ratings and notes
  ladder('critic', 'ratings', 'Critic', '⭐', 'rated', T5(1, 10, 25, 50, 100), 'rating your shows (1, 10, 25, 50, 100)', 'ratings'),
  ladder('perfect-score', 'ratings', 'Perfect score', '🌟', 'perfect', T5(1, 5, 10, 25, 50), 'giving shows the top rating (1, 5, 10, 25, 50)', 'top ratings', 'uncommon'),
  ladder('storyteller', 'ratings', 'Storyteller', '📖', 'notes', T5(1, 10, 25, 50, 100), 'writing a note on shows (1, 10, 25, 50, 100)', 'notes'),
  ladder('photographer', 'ratings', 'Photographer', '📷', 'photos', T5(1, 10, 25, 50, 100), 'adding a photo to shows (1, 10, 25, 50, 100)', 'photos'),
  ladder('all-time-favourites', 'ratings', 'All-time favourites', '💛', 'favourites', T5(1, 5, 10, 25, 50), 'marking shows as all-time favourites (1, 5, 10, 25, 50)', 'favourites', 'uncommon'),
  ladder('cried-here', 'ratings', 'Cried here', '💧', 'cried', T5(1, 3, 10, 25, 50), 'tagging a show "Cried" (1, 3, 10, 25, 50)', 'shows', 'uncommon'),
  ladder('tagger', 'ratings', 'Tag keeper', '🏷️', 'tagged', T5(5, 25, 50, 100, 250), 'adding tags to shows (5, 25, 50, 100, 250)', 'shows'),
  ladder('full-memory', 'ratings', 'Full memory', '🧠', 'fullMemory', T5(1, 10, 25, 50, 100), 'shows with a rating, photo, note and setlist (1, 10, 25, 50, 100)', 'shows', 'rare'),
  ladder('fair-judge', 'ratings', 'Fair judge', '⚖️', 'fairJudge', T3(3, 4, 5), 'using different ratings, not only the same one (3, 4, 5 different)', 'ratings', 'uncommon'),
  // Friends
  ladder('better-together', 'friends', 'Better together', '🤝', 'withFriends', T5(1, 10, 25, 50, 100), 'adding friends to shows (1, 10, 25, 50, 100)', 'shows'),
  ladder('crew', 'friends', 'Concert crew', '👯', 'friends', T5(3, 10, 20, 40, 80), 'going with different friends (3, 10, 20, 40, 80)', 'friends', 'uncommon'),
  ladder('best-friend', 'friends', 'Best concert buddy', '🫶', 'bestFriend', T5(3, 5, 10, 25, 50), 'going to many shows with the same friend (3, 5, 10, 25, 50)', 'shows', 'uncommon'),
  ladder('flying-solo', 'friends', 'Flying solo', '🧍', 'solo', T5(1, 5, 10, 25, 50), 'marking shows as solo (1, 5, 10, 25, 50)', 'solo shows'),
  ladder('group-night', 'friends', 'Group night', '🎊', 'groupNight', T5(1, 5, 10, 25, 50), 'shows with 4 or more friends (1, 5, 10, 25, 50)', 'shows', 'uncommon'),
  ladder('plus-one', 'friends', 'Plus one', '👫', 'plusOne', T5(5, 15, 30, 50, 100), 'shows with exactly one friend (5, 15, 30, 50, 100)', 'shows'),
  ladder('festival-friends', 'friends', 'Festival friends', '🧑‍🤝‍🧑', 'festivalFriends', T5(1, 3, 10, 20, 30), 'festivals with friends (1, 3, 10, 20, 30)', 'festivals'),
  ladder('new-friends-year', 'friends', 'New faces', '🙋', 'newFriendsYear', T3(2, 5, 10), 'going out with new friends in one year (2, 5, 10)', 'new friends', 'uncommon'),
  // Streaks and dates
  ladder('every-year', 'streaks', 'Every year', '🔁', 'yearRun', T5(2, 3, 5, 8, 10), 'attending at least one show in each of several years in a row (2, 3, 5, 8, 10)', 'years', 'uncommon'),
  ladder('month-streak', 'streaks', 'Month streak', '🔥', 'monthRun', T5(2, 3, 6, 9, 12), 'attending a show in several months in a row (2, 3, 6, 9, 12)', 'months', 'rare'),
  ladder('week-streak', 'streaks', 'Busy week', '⚡', 'weekWindow', T3(3, 4, 5), 'attending several shows within 7 days (3, 4, 5)', 'shows', 'rare'),
  flag('back-to-back', 'streaks', 'Back to back', '🕺', 'backToBack', 'attending shows on two days in a row (a multi-day festival counts)'),
  flag('weekend-warrior', 'streaks', 'Weekend warrior', '🛡️', 'weekendWarrior', 'attending shows on a Friday, Saturday and Sunday in a row', 'rare'),
  flag('double-header', 'streaks', 'Double header', '✌️', 'doubleHeader', 'attending two shows on the same day'),
  flag('anniversary', 'streaks', 'Anniversary', '🎂', 'anniversary', 'attending a show on the date of your very first show, in a later year', 'rare'),
  flag('fresh-start', 'streaks', 'Fresh start', '🎆', 'freshStart', 'attending a show between 1 and 7 January'),
  flag('leap-day', 'streaks', 'Leap day', '🐸', 'leapDay', 'attending a show on 29 February', 'epic'),
  flag('new-years-eve', 'streaks', 'Countdown night', '🥂', 'newYearsEve', 'attending a show on 31 December', 'rare'),
  flag('friday-13', 'streaks', 'Friday the 13th', '🕯️', 'friday13', 'attending a show on a Friday the 13th', 'rare'),
  flag('birthday-week', 'streaks', 'Birthday week', '🎈', 'birthdayWeek', 'attending a show within 3 days of your birthday (set it in Settings > Profile)', 'rare'),
  // Collector
  ladder('wishlist-dreamer', 'collector', 'Wishlist dreamer', '💭', 'wishlist', T5(3, 10, 25, 50, 100), 'keeping shows on your wishlist (3, 10, 25, 50, 100)', 'wishlist shows'),
  ladder('planner', 'collector', 'Planner', '🗓️', 'upcoming', T3(1, 3, 5), 'having shows coming up (1, 3, 5)', 'upcoming', 'common'),
  ladder('map-maker', 'collector', 'Map maker', '📍', 'mapMaker', T5(5, 15, 30, 50, 100), 'having venues with a map position (5, 15, 30, 50, 100)', 'venues', 'uncommon'),
  flag('safety-net', 'collector', 'Safety net', '🛟', 'safetyNet', 'making a complete backup or an export'),
  flag('profile-complete', 'collector', 'Know thyself', '🪪', 'profileComplete', 'adding your name and birthday to your profile'),
  flag('spotify-linked', 'collector', 'Connected', '🔗', 'spotify', 'connecting Spotify'),
  flag('home-screen', 'collector', 'On the home screen', '📲', 'installed', 'opening settracker from your home screen'),
  // Seasonal
  ladder('winter-nights', 'seasonal', 'Winter nights', '❄️', 'winter', T3(1, 5, 10), 'seeing shows from December to February (1, 5, 10)', 'shows'),
  ladder('spring-shows', 'seasonal', 'Spring shows', '🌷', 'spring', T3(1, 5, 10), 'seeing shows from March to May (1, 5, 10)', 'shows'),
  ladder('summer-shows', 'seasonal', 'Summer shows', '🌞', 'summer', T3(1, 5, 10), 'seeing shows from June to August (1, 5, 10)', 'shows'),
  ladder('autumn-shows', 'seasonal', 'Autumn shows', '🍂', 'autumn', T3(1, 5, 10), 'seeing shows from September to November (1, 5, 10)', 'shows'),
  flag('all-seasons', 'seasonal', 'All seasons', '🌈', 'allSeasons', 'seeing a show in winter, spring, summer and autumn', 'rare'),
  flag('kings-night', 'seasonal', 'King’s Day show', '🧡', 'kingsNight', 'attending a show on 27 April', 'rare'),
  flag('sinterklaas-show', 'seasonal', 'Sinterklaas show', '🎁', 'sinterklaasShow', 'attending a show on 5 December', 'rare'),
  flag('halloween-night', 'seasonal', 'Halloween night', '🎃', 'halloweenNight', 'attending a show on 31 October', 'rare'),
  flag('valentine-show', 'seasonal', 'Valentine show', '💘', 'valentineShow', 'attending a show on 14 February', 'rare'),
  flag('christmas-show', 'seasonal', 'Christmas show', '🎄', 'christmasShow', 'attending a show between 24 and 26 December', 'rare'),
  // Secret: hidden until unlocked
  flag('seven-taps', 'secret', 'Seven taps', '👆', 'eggVersion', 'tap the version number seven times', 'rare', true),
  flag('up-up-down-down', 'secret', 'Up, up, down, down', '🎮', 'eggKonami', 'a famous old cheat code', 'epic', true),
  flag('hello-logo', 'secret', 'Hello, title', '👋', 'eggLogo', 'say hello to the title of the app', 'rare', true),
  flag('egg-hunter', 'secret', 'Egg hunter', '🥚', 'eggEaster', 'find the hidden egg around Easter', 'epic', true),
  { ...ladder('trial-and-error', 'secret', 'Trial and error', '🧪', 'trials', [1, 3, 5, 10, 25], 'losing a badge by deleting the show that earned it', 'times', 'uncommon'), secret: true },
  flag('party-planner', 'secret', 'Party planner', '🥳', 'partyPlanner', 'tell the app when your birthday is', 'uncommon', true),
  flag('triple-digits', 'secret', 'Triple digits', '💯', 'tripleDigits', 'a very round number of shows', 'epic', true),
  flag('night-owl', 'secret', 'Night owl', '🦉', 'nightOwl', 'a show that starts very late', 'rare', true),
  flag('early-bird', 'secret', 'Early bird', '🐦', 'earlyBird', 'a show that starts before the afternoon', 'rare', true),
  flag('palindrome', 'secret', 'Mirror date', '🪞', 'palindrome', 'a date that reads the same backwards', 'epic', true),
  flag('hat-trick', 'secret', 'Hat trick', '🎩', 'hatTrick', 'three top-rated shows in a row', 'epic', true),
  flag('golden-year', 'secret', 'Golden year', '🏆', 'goldenYear', 'a year of at least five rated shows that were all great', 'epic', true),
]

// * Where the user stands on one badge.
export function evaluateBadge(badge, stats) {
  const value = stats[badge.metric] || 0
  const reached = badge.tiers.filter(t => value >= t).length
  const names5 = tierNamesFor(badge.tiers.length)
  const tier = reached === 0 ? null : badge.tiers.length === 1 ? 'earned' : names5[reached - 1]
  const next = reached < badge.tiers.length ? badge.tiers[reached] : null
  const prev = reached > 0 ? badge.tiers[reached - 1] : 0
  const rarity = RARITY[badge.rarity] || RARITY.common
  return {
    ...badge, value, tier, next, prev, earned: reached > 0, complete: next == null, levels: reached,
    progress: next == null ? 1 : Math.min(1, Math.max(0, (value - prev) / (next - prev))),
    xp: rarity.xp * (reached * (reached + 1) / 2), rarityLabel: rarity.label,
  }
}

export function evaluateBadges(concerts, options = {}) {
  const stats = badgeStats(concerts, options)
  const items = BADGES.map(b => evaluateBadge(b, stats))
  const keys = new Set()
  for (const b of items) for (let i = 0; i < b.levels; i++) keys.add(`${b.id}:${b.tiers.length === 1 ? 'earned' : tierNamesFor(b.tiers.length)[i]}`)
  const xp = items.reduce((n, b) => n + b.xp, 0)
  return { stats, list: items, keys, earned: items.filter(b => b.earned).length, total: items.length, xp, level: levelFor(xp) }
}

// * Levels: level L starts at 25 * L * (L - 1) XP (50, 150, 300, 500...).
// * Each name covers a few levels; the number is the first level that carries it.
export const LEVEL_BANDS = [[1, 'Newcomer'], [4, 'Ticket holder'], [7, 'Front row'], [11, 'Backstage pass'], [16, 'Headliner'], [21, 'Living legend']]
export function levelFor(xp) {
  const safe = Math.max(0, Number(xp) || 0)
  let level = 1
  while (safe >= 25 * (level + 1) * level) level += 1
  const start = 25 * level * (level - 1), end = 25 * (level + 1) * level
  return { level, title: [...LEVEL_BANDS].reverse().find(([from]) => level >= from)[1], xp: safe, into: safe - start, needed: end - start, fraction: (safe - start) / (end - start) }
}

// * Started-but-unfinished badges, closest to their next tier first. Secret badges that
// * are still locked stay out of the list so they remain a surprise.
export function closestToUnlocking(items, limit = 3) {
  return items.filter(b => b.next != null && b.value > 0 && !(b.secret && !b.earned))
    .sort((a, b) => (b.value / b.next) - (a.value / a.next) || b.progress - a.progress)
    .slice(0, limit)
}

// * Search and filter for the Badges view. `status` is 'all', 'earned' or 'locked'.
export function filterBadges(items, { query = '', status = 'all', group = 'all' } = {}) {
  const terms = String(query).toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter(b => {
    if (group !== 'all' && b.group !== group) return false
    if (status === 'earned' && !b.earned) return false
    if (status === 'locked' && b.earned) return false
    if (!terms.length) return true
    // A locked secret badge matches nothing but its category, so searching never spoils it.
    const text = b.secret && !b.earned ? 'secret' : `${b.name} ${b.hint} ${b.rarityLabel} ${b.group}`.toLowerCase()
    return terms.every(t => text.includes(t))
  })
}

export function describeKey(badgeKey) {
  const [id, tier] = badgeKey.split(':')
  const badge = BADGES.find(b => b.id === id)
  if (!badge) return badgeKey
  return tier && tier !== 'earned' ? `${badge.name} (${tier})` : badge.name
}

// * Showcase: up to three pinned badges, only ones that exist and are earned.
export function cleanShowcase(ids, items) {
  const earned = new Set(items.filter(b => b.earned).map(b => b.id))
  return [...new Set(Array.isArray(ids) ? ids : [])].filter(id => earned.has(id)).slice(0, 3)
}
