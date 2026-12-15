import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewFor, reviewYears, reviewSlides } from './yearReview.js'

const today = '2026-12-15'
let n = 0
const show = (extra = {}) => { n += 1; return { id: `s${n}`, artist: `A${n}`, venue: `V${n}`, city: `C${n}`, country: 'NL', date: '2026-03-10', type: 'concert', ...extra } }

test('years come from attended shows only, newest first', () => {
  const list = [show({ date: '2024-05-01' }), show({ date: '2026-02-01' }), show({ date: '2027-01-01' }), show({ date: '2025-01-01', wishlist: true }), show({ date: undefined })]
  assert.deepEqual(reviewYears(list, today), [2026, 2024])
})

test('counts shows, festivals and new artists for the chosen year', () => {
  const list = [
    show({ artist: 'Old', date: '2024-01-01' }),
    show({ artist: 'Old', date: '2026-01-01' }), show({ artist: 'Fresh', date: '2026-02-01' }),
    show({ type: 'festival', artist: 'Fest', date: '2026-07-01' }),
    show({ date: '2025-06-01' }),
  ]
  const r = reviewFor(list, 2026, { today })
  assert.equal(r.shows, 3)
  assert.equal(r.festivals, 1)
  assert.equal(r.concerts, 2)
  assert.equal(r.newArtists, 1)
})

test('top lists rank by count then name, and ignore blanks', () => {
  const list = [
    show({ artist: 'Muse', venue: 'Ziggo', city: 'Ams' }), show({ artist: 'muse', venue: 'Ziggo', city: 'Ams', date: '2026-04-01' }),
    show({ artist: 'Abba', venue: 'Paradiso', city: '', date: '2026-05-01' }), show({ artist: 'Zed', venue: '', city: 'Rtm', date: '2026-06-01' }),
  ]
  const r = reviewFor(list, 2026, { today })
  assert.deepEqual(r.topArtists.map(a => [a.name, a.count]), [['Muse', 2], ['Abba', 1], ['Zed', 1]])
  assert.equal(r.mostSeen.name, 'Muse')
  assert.deepEqual(r.topVenues[0], { name: 'Ziggo', count: 2 })
  assert.equal(r.topCities[0].name, 'Ams')
})

test('most-seen needs the act twice, best show is the top rating', () => {
  const single = reviewFor([show(), show({ rating: 4 }), show({ rating: 5, date: '2026-08-08', artist: 'Star' }), show({ rating: 5, date: '2026-09-09', favorite: true, artist: 'Fav' })], 2026, { today })
  assert.equal(single.mostSeen, null)
  assert.equal(single.best.artist, 'Fav')
  assert.equal(single.best.rating, 5)
})

test('a year with no shows is empty and does not throw', () => {
  const r = reviewFor([], 2020, { today })
  assert.equal(r.shows, 0)
  assert.equal(r.best, null)
  assert.equal(r.busiestMonth, null)
  assert.deepEqual(reviewSlides(r).map(s => s.id), ['intro', 'count', 'outro'])
})

test('busiest month, first and last show', () => {
  const r = reviewFor([show({ date: '2026-03-01' }), show({ date: '2026-03-20' }), show({ date: '2026-11-02' })], 2026, { today })
  assert.deepEqual(r.busiestMonth, { name: 'March', count: 2 })
  assert.equal(r.first.date, '2026-03-01')
  assert.equal(r.last.date, '2026-11-02')
})

test('slides appear only when there is something to say', () => {
  const r = reviewFor([show({ rating: 5 }), show({ artist: 'Same' }), show({ artist: 'Same', date: '2026-04-04' })], 2026, { today })
  assert.deepEqual(reviewSlides(r).map(s => s.id), ['intro', 'count', 'artists', 'mostSeen', 'venues', 'places', 'best', 'outro'])
})

test('cancelled shows and duplicates do not count', () => {
  const dup = show({ artist: 'Dup', venue: 'V', date: '2026-05-05' })
  const r = reviewFor([dup, { ...dup, id: 'again' }, show({ cancelled: true })], 2026, { today })
  assert.equal(r.shows, 1)
})
