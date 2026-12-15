import test from 'node:test'
import assert from 'node:assert/strict'
import { badgeStats, evaluateBadges, evaluateBadge, BADGES, BADGE_GROUPS, nextUp, describeKey } from './badges.js'

const today = '2026-12-15'
let n = 0
const show = (extra = {}) => { n += 1; return { id: `s${n}`, artist: `Artist ${n}`, venue: `Venue ${n}`, city: `City ${n}`, country: 'NL', date: `2020-03-${String((n % 27) + 1).padStart(2, '0')}`, type: 'concert', ...extra } }
const many = (count, extra = () => ({})) => Array.from({ length: count }, (_, i) => show(extra(i)))
const get = (concerts, id, opts = {}) => evaluateBadges(concerts, { today, ...opts }).list.find(b => b.id === id)

test('there are 20 to 30 badges with unique ids, known groups and sensible tiers', () => {
  assert.ok(BADGES.length >= 20 && BADGES.length <= 30, `count ${BADGES.length}`)
  assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length)
  const groups = new Set(BADGE_GROUPS.map(g => g.id))
  for (const b of BADGES) {
    assert.ok(groups.has(b.group), b.id)
    assert.ok([1, 3].includes(b.tiers.length), b.id)
    assert.deepEqual([...b.tiers].sort((a, c) => a - c), b.tiers, b.id)
    assert.ok(b.hint && b.name && b.icon, b.id)
  }
})

test('an empty or broken library earns nothing and never throws', () => {
  for (const input of [[], undefined, null, [null, {}, { id: 'x' }]]) {
    const r = evaluateBadges(input, { today })
    assert.equal(r.earned, 0)
    assert.equal(r.total, BADGES.length)
  }
})

test('show goer tiers: bronze at 10, silver at 50, gold at 100', () => {
  assert.equal(get(many(9), 'show-goer').tier, null)
  assert.equal(get(many(10), 'show-goer').tier, 'bronze')
  assert.equal(get(many(50), 'show-goer').tier, 'silver')
  const gold = get(many(100), 'show-goer')
  assert.equal(gold.tier, 'gold')
  assert.equal(gold.complete, true)
  assert.equal(gold.next, null)
})

test('progress points at the next tier', () => {
  const b = get(many(12), 'show-goer')
  assert.equal(b.value, 12)
  assert.equal(b.next, 50)
  assert.equal(b.tier, 'bronze')
})

test('undated, future, wishlist, cancelled and duplicate shows never count', () => {
  const list = [
    show(), show({ date: undefined }), show({ date: 'soon' }), show({ date: '2027-05-01' }),
    show({ wishlist: true }), show({ cancelled: true }), show({ status: 'cancelled' }),
  ]
  const dup = show({ artist: 'Same', venue: 'Same', date: '2020-05-05' })
  list.push(dup, { ...dup, id: 'other-id' }, dup)
  assert.equal(badgeStats(list, { today }).shows, 2)
})

test('first festival and festival regular count festivals, not concerts', () => {
  assert.equal(get(many(5), 'first-festival').earned, false)
  assert.equal(get([show({ type: 'festival' })], 'first-festival').earned, true)
  assert.equal(get(many(3, () => ({ type: 'festival' })), 'festival-regular').tier, 'bronze')
})

test('a three-day festival earns the marathon and back to back', () => {
  const fest = show({ type: 'festival', date: '2020-08-01', endDate: '2020-08-03' })
  assert.equal(get([fest], 'festival-marathon').earned, true)
  assert.equal(get([fest], 'back-to-back').earned, true)
  assert.equal(get([show({ type: 'festival', date: '2020-08-01' })], 'festival-marathon').earned, false)
})

test('back to back needs consecutive days, across month ends too', () => {
  assert.equal(get([show({ date: '2020-03-10' }), show({ date: '2020-03-12' })], 'back-to-back').earned, false)
  assert.equal(get([show({ date: '2020-03-31' }), show({ date: '2020-04-01' })], 'back-to-back').earned, true)
  assert.equal(get([show({ date: '2020-12-31' }), show({ date: '2021-01-01' })], 'back-to-back').earned, true)
})

test('double header needs two different shows on one day', () => {
  assert.equal(get([show({ date: '2020-05-05' }), show({ date: '2020-05-05' })], 'double-header').earned, true)
  assert.equal(get([show({ date: '2020-05-05' })], 'double-header').earned, false)
})

test('same artist counts concerts of one artist, ignoring case and festivals', () => {
  const list = ['Muse', 'muse ', 'MUSE'].map((artist, i) => show({ artist, date: `2020-0${i + 1}-10` }))
  assert.equal(get(list, 'same-artist').tier, 'bronze')
  const withFest = [...list.slice(0, 2), show({ artist: 'Muse', type: 'festival', date: '2020-09-10' })]
  assert.equal(get(withFest, 'same-artist').earned, false)
})

test('places are counted once each, blanks ignored, same city name in two countries differs', () => {
  const list = [
    show({ venue: 'A', city: 'Paris', country: 'FR' }), show({ venue: 'a ', city: 'paris', country: 'fr' }),
    show({ venue: '', city: '', country: '' }), show({ venue: 'B', city: 'Paris', country: 'US' }),
  ]
  const s = badgeStats(list, { today })
  assert.equal(s.venues, 2)
  assert.equal(s.cities, 2)
  assert.equal(s.countries, 2)
})

test('ratings follow the rating scale: perfect means the top of 5 or of 10', () => {
  assert.equal(get([show({ rating: 5 })], 'perfect-score').earned, true)
  assert.equal(get([show({ rating: 5 })], 'perfect-score', { ratingMax: 10 }).earned, false)
  assert.equal(get([show({ rating: 10 })], 'perfect-score', { ratingMax: 10 }).earned, true)
  assert.equal(get([show({ rating: 0 }), show({ rating: null })], 'critic').earned, false)
  assert.equal(get([show({ rating: 3 })], 'critic').tier, 'bronze')
})

test('photos, setlists and notes need real content', () => {
  assert.equal(get([show({ photo: '' }), show({ photo: '   ' })], 'photographer').earned, false)
  assert.equal(get([show({ photo: 'a/b.jpg' })], 'photographer').earned, true)
  assert.equal(get([show({ setlist: [] })], 'setlist-keeper').earned, false)
  assert.equal(get([show({ setlist: ['One'] })], 'setlist-keeper').earned, true)
  assert.equal(get([show({ notes: '  ' })], 'storyteller').earned, false)
  assert.equal(get([show({ notes: 'Loud.' })], 'storyteller').earned, true)
})

test('friends are unique people, solo is only when marked solo', () => {
  const list = [show({ friends: ['Emma', 'emma', 'Tom'] }), show({ friends: ['Sarah'] }), show({ solo: true })]
  assert.equal(get(list, 'crew').tier, 'bronze')
  assert.equal(get(list, 'flying-solo').tier, 'bronze')
  assert.equal(get(list, 'better-together').value, 2)
})

test('years: busiest year and the longest run of consecutive years', () => {
  const list = [2018, 2019, 2020, 2022].map(y => show({ date: `${y}-06-01` }))
  assert.equal(get(list, 'every-year').value, 3)
  assert.equal(get(list, 'every-year').tier, 'bronze')
  const busy = many(5, i => ({ date: `2021-0${(i % 9) + 1}-15`, artist: `B${i}`, venue: `V${i}` }))
  assert.equal(get(busy, 'busy-year').tier, 'bronze')
})

test('calendar extras: January opener, leap day, online, upcoming, wishlist', () => {
  assert.equal(get([show({ date: '2021-01-03' })], 'fresh-start').earned, true)
  assert.equal(get([show({ date: '2021-01-09' })], 'fresh-start').earned, false)
  assert.equal(get([show({ date: '2020-02-29' })], 'leap-day').earned, true)
  assert.equal(get([show({ attendanceMode: 'online' })], 'at-home').earned, true)
  assert.equal(get([show({ date: '2027-01-01' })], 'looking-ahead').earned, true)
  assert.equal(get([show({ date: '2027-01-01', wishlist: true })], 'looking-ahead').earned, false)
  assert.equal(get(many(3, () => ({ wishlist: true })), 'wishlist-dreamer').tier, 'bronze')
})

test('unlock keys list each tier reached, so each tier can celebrate once', () => {
  const r = evaluateBadges(many(50), { today })
  assert.ok(r.keys.has('first-show:earned'))
  assert.ok(r.keys.has('show-goer:bronze'))
  assert.ok(r.keys.has('show-goer:silver'))
  assert.equal(r.keys.has('show-goer:gold'), false)
  assert.equal(describeKey('show-goer:silver'), 'Show goer (silver)')
  assert.equal(describeKey('first-show:earned'), 'First show')
})

test('next up is the started badge closest to its next tier', () => {
  const r = evaluateBadges(many(9), { today })
  assert.ok(nextUp(r.list))
  assert.equal(nextUp(evaluateBadges([], { today }).list), null)
})

test('evaluateBadge handles a stat that is missing', () => {
  const b = evaluateBadge(BADGES[0], {})
  assert.equal(b.earned, false)
  assert.equal(b.value, 0)
})
