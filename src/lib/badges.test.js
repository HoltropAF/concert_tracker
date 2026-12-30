import test from 'node:test'
import assert from 'node:assert/strict'
import { badgeStats, evaluateBadges, evaluateBadge, BADGES, BADGE_GROUPS, closestToUnlocking, describeKey, levelFor, filterBadges, cleanShowcase, tierNamesFor } from './badges.js'

const today = '2026-12-15'
let n = 0
const show = (extra = {}) => { n += 1; return { id: `s${n}`, artist: `Artist ${n}`, venue: `Venue ${n}`, city: `City ${n}`, country: 'NL', date: `2020-03-${String((n % 27) + 1).padStart(2, '0')}`, type: 'concert', ...extra } }
const many = (count, extra = () => ({})) => Array.from({ length: count }, (_, i) => show(extra(i)))
const get = (concerts, id, opts = {}) => evaluateBadges(concerts, { today, ...opts }).list.find(b => b.id === id)
const earned = (concerts, id, opts) => get(concerts, id, opts).earned

test('there are 100+ badges with unique ids, 12 categories and valid tiers', () => {
  assert.ok(BADGES.length >= 100, `count ${BADGES.length}`)
  assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length)
  assert.deepEqual(BADGE_GROUPS.map(g => g.id), ['shows', 'festivals', 'artists', 'venues', 'travel', 'songs', 'ratings', 'friends', 'streaks', 'collector', 'seasonal', 'secret'])
  const groups = new Set(BADGE_GROUPS.map(g => g.id))
  for (const b of BADGES) {
    assert.ok(groups.has(b.group), b.id)
    assert.ok([1, 3, 5].includes(b.tiers.length), b.id)
    assert.deepEqual([...b.tiers].sort((a, c) => a - c), b.tiers, b.id)
    assert.ok(b.hint && b.name && b.icon && ['common', 'uncommon', 'rare', 'epic'].includes(b.rarity), b.id)
    if (b.tiers.length > 1) assert.equal(tierNamesFor(b.tiers.length).length, b.tiers.length)
  }
  for (const g of BADGE_GROUPS) assert.ok(BADGES.some(b => b.group === g.id), `empty group ${g.id}`)
  assert.ok(BADGES.filter(b => b.secret).length >= 8)
  assert.ok(BADGES.filter(b => b.secret).every(b => b.group === 'secret'))
})

test('every badge reads a number that really exists', () => {
  const stats = badgeStats([], { today })
  for (const b of BADGES) assert.ok(b.metric in stats, `${b.id} -> ${b.metric}`)
})

test('an empty or broken library earns nothing and never throws', () => {
  for (const input of [[], undefined, null, [null, {}, { id: 'x' }]]) {
    const r = evaluateBadges(input, { today })
    assert.equal(r.earned, 0)
    assert.equal(r.total, BADGES.length)
    assert.equal(r.xp, 0)
    assert.equal(r.level.level, 1)
  }
})

test('tiers: 5 steps for show goer, progress points at the next tier', () => {
  assert.equal(get(many(9), 'show-goer').tier, null)
  assert.equal(get(many(10), 'show-goer').tier, 'bronze')
  assert.equal(get(many(25), 'show-goer').tier, 'silver')
  assert.equal(get(many(50), 'show-goer').tier, 'gold')
  assert.equal(get(many(100), 'show-goer').tier, 'platinum')
  const top = get(many(250), 'show-goer')
  assert.equal(top.tier, 'diamond')
  assert.equal(top.complete, true)
  const mid = get(many(17), 'show-goer')
  assert.equal(mid.next, 25)
  assert.ok(mid.progress > 0.4 && mid.progress < 0.6)
})

test('undated, future, wishlist, cancelled and duplicate shows never count', () => {
  const dup = show({ artist: 'Same', venue: 'Same', date: '2020-05-05' })
  const list = [show(), show({ date: undefined }), show({ date: 'soon' }), show({ date: '2027-05-01' }), show({ wishlist: true }), show({ cancelled: true }), show({ status: 'cancelled' }), dup, { ...dup, id: 'other-id' }, dup]
  assert.equal(badgeStats(list, { today }).shows, 2)
})

test('festivals: first, regular, marathon, lineup, years, summer, abroad, days', () => {
  assert.equal(earned(many(5), 'first-festival'), false)
  assert.equal(earned([show({ type: 'festival' })], 'first-festival'), true)
  assert.equal(get(many(3, () => ({ type: 'festival' })), 'festival-regular').tier, 'bronze')
  const fest = show({ type: 'festival', date: '2020-08-01', endDate: '2020-08-03', acts: [{}, {}, {}, {}, {}, {}, {}, {}, {}, {}], country: 'BE' })
  assert.equal(earned([fest], 'festival-marathon'), true)
  assert.equal(earned([show({ type: 'festival', date: '2020-08-01' })], 'festival-marathon'), false)
  assert.equal(get([fest], 'lineup-lover').tier, 'bronze')
  assert.equal(earned([fest], 'summer-fest'), true)
  assert.equal(earned([fest], 'festival-abroad', { defaultCountry: 'NL' }), true)
  assert.equal(earned([fest], 'festival-abroad'), false)
  assert.equal(get([fest], 'festival-days').value, 3)
  assert.equal(get([show({ type: 'festival', date: '2019-07-01' }), show({ type: 'festival', date: '2021-07-01' })], 'festival-years').tier, 'bronze')
})

test('artists: same artist ignores case and festivals, new artists, support, genres', () => {
  const muse = ['Muse', 'muse ', 'MUSE'].map((artist, i) => show({ artist, date: `2020-0${i + 1}-10` }))
  assert.equal(get(muse, 'same-artist').tier, 'bronze')
  assert.equal(earned(muse, 'encore'), true)
  assert.equal(earned([...muse.slice(0, 2), show({ artist: 'Muse', type: 'festival', date: '2020-09-10' })], 'same-artist'), false)
  assert.equal(get(many(6, i => ({ date: `2021-0${(i % 6) + 1}-10` })), 'new-artists-year').value, 6)
  assert.equal(get([show({ seenAs: 'Support' }), show({ seenAs: 'Guest' }), show({ seenAs: 'Headliner' })], 'opening-act').value, 2)
  assert.equal(get(many(4, i => ({ genre: ['Rock', 'rock', 'Pop', 'Jazz'][i] })), 'genre-hopper').tier, 'bronze')
  assert.equal(get(many(2, i => ({ language: i ? ['Dutch', 'English'] : 'French' })), 'language-hopper').tier, 'bronze')
  assert.equal(get([show({ artist: 'A', date: '2019-01-01' }), show({ artist: 'A', date: '2020-01-01' }), show({ artist: 'a', date: '2021-01-01' })], 'loyal-years').tier, 'silver')
})

test('venues, cities and travel', () => {
  const list = [show({ venue: 'A', city: 'Paris', country: 'FR' }), show({ venue: 'a ', city: 'paris', country: 'fr' }), show({ venue: '', city: '', country: '' }), show({ venue: 'B', city: 'Paris', country: 'US' })]
  const s = badgeStats(list, { today })
  assert.equal(s.venues, 2)
  assert.equal(s.cities, 2)
  assert.equal(s.countries, 2)
  assert.equal(get(many(3, i => ({ venue: 'Same', date: `2020-04-0${i + 1}` })), 'home-venue').tier, 'bronze')
  assert.equal(get([show({ venueSize: 'Small' }), show({ venueSize: 'Arena' }), show({ venueSize: 'Stadium' })], 'every-size').value, 3)
  const info = { A: { lat: 52.37, lng: 4.9 }, B: { lat: 52.52, lng: 13.4 } }
  const trip = [show({ venue: 'A', date: '2020-01-01', country: 'NL' }), show({ venue: 'B', date: '2020-02-01', country: 'DE' })]
  assert.equal(get(trip, 'far-hop', { venueInfo: info }).tier, 'silver')
  assert.equal(earned(trip, 'border-crosser'), true)
  assert.equal(get(trip, 'abroad', { defaultCountry: 'NL' }).value, 1)
  assert.equal(get(trip, 'map-maker', { venueInfo: info }).value, 2)
  assert.equal(earned([show({ attendanceMode: 'online' })], 'at-home'), true)
})

test('songs and setlists', () => {
  const sets = [['A', 'B', 'C'], ['a', 'D'], [{ name: 'A' }, '']]
  const list = sets.map((setlist, i) => show({ setlist, date: `2020-0${i + 1}-01` }))
  const s = badgeStats(list, { today })
  assert.equal(s.setlists, 3)
  assert.equal(s.songsLogged, 6)
  assert.equal(s.uniqueSongs, 4)
  assert.equal(s.songRepeat, 3)
  assert.equal(get([show({ setlist: Array.from({ length: 25 }, (_, i) => `S${i}`) })], 'long-set').tier, 'bronze')
  assert.equal(earned([show({ setlist: [] })], 'setlist-keeper'), false)
})

test('ratings, notes, photos and memories need real content', () => {
  assert.equal(earned([show({ rating: 5 })], 'perfect-score'), true)
  assert.equal(earned([show({ rating: 5 })], 'perfect-score', { ratingMax: 10 }), false)
  assert.equal(earned([show({ rating: 10 })], 'perfect-score', { ratingMax: 10 }), true)
  assert.equal(earned([show({ rating: 0 }), show({ rating: null })], 'critic'), false)
  assert.equal(earned([show({ photo: '  ' })], 'photographer'), false)
  assert.equal(earned([show({ photo: 'a/b.jpg' })], 'photographer'), true)
  assert.equal(earned([show({ notes: '  ' })], 'storyteller'), false)
  assert.equal(earned([show({ favorite: true })], 'all-time-favourites'), true)
  assert.equal(earned([show({ tags: ['Cried'] })], 'cried-here'), true)
  assert.equal(earned([show({ rating: 4, photo: 'p', notes: 'n', setlist: ['x'] })], 'full-memory'), true)
  assert.equal(earned([show({ rating: 4, photo: 'p', notes: 'n' })], 'full-memory'), false)
  assert.equal(get(many(3, i => ({ rating: [3, 4, 5][i] })), 'fair-judge').tier, 'bronze')
})

test('friends: unique people, solo only when marked, group nights', () => {
  const list = [show({ friends: ['Emma', 'emma', 'Tom'] }), show({ friends: ['Sarah'] }), show({ solo: true }), show({ friends: ['a', 'b', 'c', 'd'], type: 'festival' })]
  assert.equal(get(list, 'crew').tier, 'bronze')
  assert.equal(get(list, 'flying-solo').tier, 'bronze')
  assert.equal(get(list, 'better-together').value, 3)
  assert.equal(get(list, 'group-night').value, 1)
  assert.equal(get(list, 'plus-one').value, 1)
  assert.equal(get(list, 'festival-friends').value, 1)
  assert.equal(get([show({ friends: ['Emma'], date: '2019-01-01' }), show({ friends: ['Emma'], date: '2020-01-01' }), show({ friends: ['Emma', 'Tom'], date: '2021-01-01' })], 'best-friend').tier, 'bronze')
})

test('streaks: years, months, weeks, consecutive days, weekends, double headers', () => {
  assert.equal(get([2018, 2019, 2020, 2022].map(y => show({ date: `${y}-06-01` })), 'every-year').value, 3)
  assert.equal(get(['2020-11-05', '2020-12-05', '2021-01-05', '2021-03-05'].map(date => show({ date })), 'month-streak').value, 3)
  assert.equal(get(['2020-05-01', '2020-05-03', '2020-05-07', '2020-05-20'].map(date => show({ date })), 'week-streak').value, 3)
  assert.equal(earned([show({ date: '2020-03-10' }), show({ date: '2020-03-12' })], 'back-to-back'), false)
  assert.equal(earned([show({ date: '2020-12-31' }), show({ date: '2021-01-01' })], 'back-to-back'), true)
  assert.equal(earned([show({ type: 'festival', date: '2020-08-01', endDate: '2020-08-02' })], 'back-to-back'), true)
  assert.equal(earned(['2026-12-04', '2026-12-05', '2026-12-06'].map(date => show({ date })), 'weekend-warrior', { today: '2027-01-01' }), true)
  assert.equal(earned(['2026-12-03', '2026-12-04', '2026-12-05'].map(date => show({ date })), 'weekend-warrior', { today: '2027-01-01' }), false)
  assert.equal(earned([show({ date: '2020-05-05' }), show({ date: '2020-05-05' })], 'double-header'), true)
  assert.equal(earned([show({ date: '2020-05-05' })], 'double-header'), false)
})

test('dates: anniversary, fresh start, leap day, New Year’s Eve, Friday the 13th, birthday week', () => {
  assert.equal(earned([show({ date: '2019-06-10' }), show({ date: '2021-06-10' })], 'anniversary'), true)
  assert.equal(earned([show({ date: '2019-06-10' }), show({ date: '2019-06-10', artist: 'x', venue: 'y' })], 'anniversary'), false)
  assert.equal(earned([show({ date: '2021-01-03' })], 'fresh-start'), true)
  assert.equal(earned([show({ date: '2021-01-09' })], 'fresh-start'), false)
  assert.equal(earned([show({ date: '2020-02-29' })], 'leap-day'), true)
  assert.equal(earned([show({ date: '2020-12-31' })], 'new-years-eve'), true)
  assert.equal(earned([show({ date: '2026-02-13' })], 'friday-13'), true)
  assert.equal(earned([show({ date: '2026-02-12' })], 'friday-13'), false)
  assert.equal(earned([show({ date: '2020-05-10' })], 'birthday-week', { birthday: { month: 5, day: 12 } }), true)
  assert.equal(earned([show({ date: '2020-05-10' })], 'birthday-week', { birthday: { month: 5, day: 20 } }), false)
  assert.equal(earned([show({ date: '2020-05-10' })], 'birthday-week'), false)
})

test('busy periods and calendar spread', () => {
  assert.equal(get(many(5, i => ({ date: `2021-0${(i % 9) + 1}-15` })), 'busy-year').tier, 'bronze')
  assert.equal(get(many(3, i => ({ date: `2021-04-0${i + 1}` })), 'busy-month').tier, 'bronze')
  assert.equal(get(many(6, i => ({ date: `2021-0${i + 1}-15` })), 'every-month').tier, 'bronze')
  assert.equal(get([show({ date: '2020-01-05' })], 'long-haul', { today: '2026-12-15' }).tier, 'silver')
  assert.equal(get([show({ date: '2020-01-05' }), show({ date: '2020-01-06' })], 'midweek').value + get([show({ date: '2020-01-05' }), show({ date: '2020-01-06' })], 'weekender').value, 2)
})

test('seasons and special days', () => {
  assert.equal(get([show({ date: '2020-12-10' })], 'winter-nights').value, 1)
  assert.equal(earned(['2020-01-10', '2020-04-10', '2020-07-10', '2020-10-10'].map(date => show({ date })), 'all-seasons'), true)
  assert.equal(earned(['2020-01-10', '2020-04-10', '2020-07-10'].map(date => show({ date })), 'all-seasons'), false)
  for (const [id, date] of [['kings-night', '2020-04-27'], ['sinterklaas-show', '2020-12-05'], ['halloween-night', '2020-10-31'], ['valentine-show', '2020-02-14'], ['christmas-show', '2020-12-25']]) {
    assert.equal(earned([show({ date })], id), true, id)
    assert.equal(earned([show({ date: '2020-06-06' })], id), false, id)
  }
})

test('collector: wishlist, upcoming, local flags', () => {
  assert.equal(get(many(3, () => ({ wishlist: true })), 'wishlist-dreamer').tier, 'bronze')
  assert.equal(earned([show({ date: '2027-01-01' })], 'planner'), true)
  assert.equal(earned([show({ date: '2027-01-01', wishlist: true })], 'planner'), false)
  assert.equal(earned([], 'safety-net', { flags: { backup: true } }), true)
  assert.equal(earned([], 'home-screen', { flags: { installed: true } }), true)
  assert.equal(earned([], 'spotify-linked'), false)
})

test('secret badges stay hidden until unlocked and are earned from their own rules', () => {
  assert.equal(earned([], 'seven-taps', { flags: { eggVersion: true } }), true)
  assert.equal(earned([], 'egg-hunter', { flags: { eggEaster: true } }), true)
  assert.equal(earned([], 'party-planner', { birthday: { month: 3, day: 9 } }), true)
  assert.equal(earned(many(100), 'triple-digits'), true)
  assert.equal(earned([show({ showTime: '23:30' })], 'night-owl'), true)
  assert.equal(earned([show({ showTime: '12:00' })], 'early-bird'), true)
  assert.equal(earned([show({ showTime: 'late' })], 'night-owl'), false)
  assert.equal(earned([show({ date: '2020-02-02' })], 'palindrome'), true)
  assert.equal(earned([show({ date: '2020-02-03' })], 'palindrome'), false)
  assert.equal(earned(['2020-01-01', '2020-02-01', '2020-03-01'].map(date => show({ date, rating: 5 })), 'hat-trick'), true)
  assert.equal(earned(['2020-01-01', '2020-02-01', '2020-03-01'].map((date, i) => show({ date, rating: i === 1 ? 3 : 5 })), 'hat-trick'), false)
  assert.equal(earned(Array.from({ length: 5 }, (_, i) => show({ date: `2021-0${i + 1}-10`, rating: 4 })), 'golden-year'), true)
})

test('levels and XP grow with tiers and rarity, with a title per level', () => {
  assert.equal(levelFor(0).level, 1)
  assert.equal(levelFor(0).title, 'Newcomer')
  assert.equal(levelFor(49).level, 1)
  assert.equal(levelFor(50).level, 2)
  assert.equal(levelFor(150).level, 3)
  assert.ok(levelFor(100000).title)
  const bronze = evaluateBadge(BADGES.find(b => b.id === 'show-goer'), { shows: 10 })
  const silver = evaluateBadge(BADGES.find(b => b.id === 'show-goer'), { shows: 25 })
  assert.ok(silver.xp > bronze.xp && bronze.xp > 0)
  const rare = evaluateBadge(BADGES.find(b => b.id === 'leap-day'), { leapDay: 1 })
  assert.ok(rare.xp > evaluateBadge(BADGES.find(b => b.id === 'first-show'), { shows: 1 }).xp)
  const r = evaluateBadges(many(30), { today })
  assert.ok(r.xp > 0 && r.level.fraction >= 0 && r.level.fraction < 1)
})

test('closest to unlocking lists started badges and never spoils locked secrets', () => {
  const r = evaluateBadges(many(9), { today })
  const close = closestToUnlocking(r.list, 3)
  assert.ok(close.length > 0 && close.length <= 3)
  assert.ok(close.every(b => b.next != null && b.value > 0 && !b.secret))
})

test('search and filters work on names, hints, status and category', () => {
  const r = evaluateBadges(many(12), { today })
  assert.ok(filterBadges(r.list, { query: 'festival' }).every(b => /festival/.test(`${b.name} ${b.hint} ${b.rarityLabel} ${b.group}`.toLowerCase())))
  assert.ok(filterBadges(r.list, { status: 'earned' }).every(b => b.earned))
  assert.ok(filterBadges(r.list, { status: 'locked' }).every(b => !b.earned))
  assert.ok(filterBadges(r.list, { group: 'festivals' }).every(b => b.group === 'festivals'))
  assert.equal(filterBadges(r.list, { query: 'palindrome' }).length, 0)
  assert.equal(filterBadges(r.list, { query: 'mirror' }).length, 0)
  assert.ok(filterBadges(r.list, { query: 'secret' }).some(b => b.secret))
  assert.equal(filterBadges(r.list, { query: 'zzzz nothing' }).length, 0)
  assert.equal(filterBadges(r.list).length, BADGES.length)
})

test('showcase keeps at most three earned badges, ignoring junk', () => {
  const r = evaluateBadges(many(12), { today })
  const earnedIds = r.list.filter(b => b.earned).map(b => b.id)
  assert.deepEqual(cleanShowcase([earnedIds[0], earnedIds[0], 'nope', earnedIds[1], earnedIds[2], earnedIds[3]], r.list), earnedIds.slice(0, 3))
  assert.deepEqual(cleanShowcase(null, r.list), [])
  assert.deepEqual(cleanShowcase(['leap-day'], r.list), [])
})

test('unlock keys list each tier reached so each tier celebrates once', () => {
  const r = evaluateBadges(many(25), { today })
  assert.ok(r.keys.has('first-show:earned'))
  assert.ok(r.keys.has('show-goer:bronze'))
  assert.ok(r.keys.has('show-goer:silver'))
  assert.equal(r.keys.has('show-goer:gold'), false)
  assert.equal(describeKey('show-goer:silver'), 'Show goer (silver)')
  assert.equal(describeKey('first-show:earned'), 'First show')
})

test('trial and error stays hidden until deleting a show cost a badge', () => {
  const badge = trials => evaluateBadges([], { today, flags: { trials } }).list.find(b => b.id === 'trial-and-error')
  assert.equal(badge(0).earned, false)
  assert.equal(badge(0).secret, true)
  assert.equal(badge(3).value, 3)
  assert.equal(badge(3).levels, 2)
})
