import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewFor, reviewYears, reviewSlides, slideContent, colourFor, SLIDE_COLOURS, bestShow, cried, groupShows, newestFirst, priciestShow } from './yearReview.js'

const today = '2026-12-15'
let n = 0
const show = (extra = {}) => { n += 1; return { id: `s${n}`, artist: `A${n}`, venue: `V${n}`, city: `C${n}`, country: 'NL', date: '2026-03-10', type: 'concert', ...extra } }
const opts = { today }

test('years come from attended shows only, newest first', () => {
  const list = [show({ date: '2024-05-01' }), show({ date: '2026-02-01' }), show({ date: '2027-01-01' }), show({ date: '2025-01-01', wishlist: true }), show({ date: undefined })]
  assert.deepEqual(reviewYears(list, today), [2026, 2024])
})

test('counts shows, festivals and new artists for the chosen year', () => {
  const list = [show({ artist: 'Old', date: '2024-01-01' }), show({ artist: 'Old', date: '2026-01-01' }), show({ artist: 'Fresh', date: '2026-02-01' }), show({ type: 'festival', artist: 'Fest', date: '2026-07-01' }), show({ date: '2025-06-01' })]
  const r = reviewFor(list, 2026, opts)
  assert.equal(r.shows, 3)
  assert.equal(r.festivals, 1)
  assert.equal(r.concerts, 2)
  assert.equal(r.newArtists, 1)
})

test('the all-time edition covers every year and has no new-artist count', () => {
  const list = [show({ date: '2019-01-01' }), show({ date: '2024-05-01' }), show({ date: '2026-02-01' })]
  const r = reviewFor(list, 'all', opts)
  assert.equal(r.shows, 3)
  assert.equal(r.label, 'All time')
  assert.equal(r.newArtists, 0)
  assert.equal(r.yearCount, 3)
  assert.equal(slideContent('intro', r).kicker, 'Your whole story')
})

test('top lists rank by count then name, and ignore blanks', () => {
  const list = [show({ artist: 'Muse', venue: 'Ziggo', city: 'Ams' }), show({ artist: 'muse', venue: 'Ziggo', city: 'Ams', date: '2026-04-01' }), show({ artist: 'Abba', venue: 'Paradiso', city: '', date: '2026-05-01' }), show({ artist: 'Zed', venue: '', city: 'Rtm', date: '2026-06-01' })]
  const r = reviewFor(list, 2026, opts)
  assert.deepEqual(r.topArtists.map(a => [a.name, a.count]), [['Muse', 2], ['Abba', 1], ['Zed', 1]])
  assert.equal(r.mostSeen.name, 'Muse')
  assert.deepEqual(r.topVenues[0], { name: 'Ziggo', count: 2 })
  assert.equal(r.mostSeenVenue.name, 'Ziggo')
  assert.equal(r.topCities[0].name, 'Ams')
  assert.equal(r.cityCount, 2)
})

test('most-seen needs the act twice, best show is the top rating', () => {
  const r = reviewFor([show(), show({ rating: 4 }), show({ rating: 5, date: '2026-08-08', artist: 'Star' }), show({ rating: 5, date: '2026-09-09', favorite: true, artist: 'Fav' })], 2026, opts)
  assert.equal(r.mostSeen, null)
  assert.equal(r.mostSeenVenue, null)
  assert.equal(r.best.artist, 'Fav')
  assert.equal(r.avgRating, 4.7)
  assert.equal(r.ratedCount, 3)
})

test('top songs need two plays, friends are counted once per show', () => {
  const list = [show({ setlist: ['A', 'B'], friends: ['Emma', 'Emma', 'Tom'] }), show({ setlist: ['a', 'C'], friends: ['Emma'], date: '2026-04-01' }), show({ setlist: [{ name: 'A' }], date: '2026-05-01' })]
  const r = reviewFor(list, 2026, opts)
  assert.deepEqual(r.topSongs, [{ name: 'A', count: 3 }])
  assert.deepEqual(r.topFriends, [{ name: 'Emma', count: 2 }, { name: 'Tom', count: 1 }])
})

test('distance, spend, busiest month, streak, first and last show', () => {
  const info = { A: { lat: 52.37, lng: 4.9 }, B: { lat: 52.52, lng: 13.4 } }
  const list = [show({ venue: 'A', date: '2026-03-01', ticketPrice: 40 }), show({ venue: 'B', date: '2026-03-20', ticketPrice: '25' }), show({ venue: 'A', date: '2026-04-02', ticketPrice: 0 }), show({ date: '2026-09-02' })]
  const r = reviewFor(list, 2026, { today, venueInfo: info })
  assert.ok(r.km > 900 && r.km < 1300)
  assert.deepEqual(r.spend, { total: 65, count: 2 })
  assert.deepEqual(r.busiestMonth, { name: 'March', count: 2 })
  assert.equal(r.monthRun, 2)
  assert.equal(r.first.date, '2026-03-01')
  assert.equal(r.last.date, '2026-09-02')
})

test('a year with no shows is empty and does not throw', () => {
  const r = reviewFor([], 2020, opts)
  assert.equal(r.shows, 0)
  assert.equal(r.best, null)
  assert.equal(r.busiestMonth, null)
  assert.equal(r.avgRating, null)
  assert.equal(r.spend, null)
  assert.deepEqual(reviewSlides(r).map(s => s.id), ['intro', 'count', 'outro'])
})

test('slides appear only when there is something to say', () => {
  const rich = reviewFor([show({ rating: 5, setlist: ['x'], friends: ['E'], ticketPrice: 20 }), show({ artist: 'Same', rating: 4, setlist: ['x'], friends: ['E'] }), show({ artist: 'Same', date: '2026-04-04', setlist: ['x'] })], 2026, opts)
  assert.deepEqual(reviewSlides(rich).map(s => s.id), ['intro', 'count', 'artists', 'mostSeen', 'venues', 'places', 'songs', 'friends', 'rating', 'busiest', 'firstLast', 'spend', 'outro'])
  const plain = reviewFor([show()], 2026, opts)
  assert.deepEqual(reviewSlides(plain).map(s => s.id), ['intro', 'count', 'artists', 'venues', 'places', 'busiest', 'outro'])
})

test('every slide has plain content and a readable colour', () => {
  const rich = reviewFor([show({ rating: 5, setlist: ['x'], friends: ['E'], ticketPrice: 20 }), show({ artist: 'Same', rating: 4, setlist: ['x'], friends: ['E'] }), show({ artist: 'Same', date: '2026-04-04', setlist: ['x'] })], 2026, opts)
  for (const s of reviewSlides(rich)) {
    const c = slideContent(s.id, rich)
    assert.ok(c.kicker && c.art, s.id)
    assert.ok(c.big !== undefined || c.lines.length > 0, s.id)
  }
  assert.equal(slideContent('count', rich).big, 3)
  assert.equal(slideContent('count', rich).suffix, 'shows')
  assert.ok(SLIDE_COLOURS.length >= 5)
  assert.equal(colourFor(SLIDE_COLOURS.length).bg, SLIDE_COLOURS[0].bg)
})

test('cancelled shows and duplicates do not count', () => {
  const dup = show({ artist: 'Dup', venue: 'V', date: '2026-05-05' })
  const r = reviewFor([dup, { ...dup, id: 'again' }, show({ cancelled: true })], 2026, opts)
  assert.equal(r.shows, 1)
})

test('pictures for the slides come only from stored cover photos', () => {
  const shows = [
    show({ artist: 'A', date: '2025-01-10', rating: 3, photo: 'p/a.jpg' }), show({ artist: 'A', date: '2025-02-10', rating: 5, photo: 'p/a2.jpg' }),
    show({ artist: 'B', date: '2025-03-10', rating: 4, photo: 'p/a.jpg' }), show({ artist: 'C', date: '2025-04-10', photo: '  ' }),
    ...Array.from({ length: 6 }, (_, i) => show({ artist: 'X' + i, date: '2025-05-1' + i, photo: 'p/x' + i + '.jpg' })),
  ]
  const r = reviewFor(shows, 2025, { today: '2026-12-15', artistPhotos: {} })
  assert.equal(r.covers.length, 6); assert.equal(r.covers[0].path, 'p/a2.jpg')
  assert.equal(new Set(r.covers.map(c => c.path)).size, 6)
  assert.equal(r.mostSeenPhoto, 'p/a.jpg'); assert.equal(r.bestPhoto, 'p/a2.jpg')
  assert.ok(reviewSlides(r).some(s => s.id === 'faces'))
  assert.deepEqual(slideContent('mostSeen', r).photos, ['p/a.jpg']); assert.equal(slideContent('mostSeen', r).cover, true); assert.equal(slideContent('faces', r).grid, true)
  assert.equal(slideContent('faces', r).photos.length, 4); assert.equal(slideContent('faces', r).tiles, 4)
  const none = reviewFor([show({ artist: 'A', date: '2025-01-10' })], 2025, { today: '2026-12-15' })
  assert.deepEqual(none.covers, []); assert.equal(none.mostSeenPhoto, null); assert.equal(reviewSlides(none).some(s => s.id === 'faces'), false)
  assert.equal(reviewSlides(reviewFor([show({ artist: 'Solo', date: '2025-01-10', photo: 'p/s.jpg' })], 2025, { today: '2026-12-15' })).some(s => s.id === 'faces'), true)
  assert.deepEqual(slideContent('rating', none).photos, [])
  const fromArtist = reviewFor([show({ artist: 'A', date: '2025-01-10' }), show({ artist: 'A', date: '2025-02-10' })], 2025, { today: '2026-12-15', artistPhotos: { A: 'artist/a.jpg' } })
  assert.equal(fromArtist.mostSeenPhoto, 'artist/a.jpg')
})

test('best show: 5 stars, then the one you cried at, then an all-time favourite, then the earliest', () => {
  const a = show({ artist: 'Early', date: '2026-01-01', rating: 5 }), b = show({ artist: 'Late', date: '2026-09-01', rating: 5 })
  assert.equal(bestShow([b, a]).artist, 'Early')
  const c = show({ artist: 'Cried', date: '2026-10-01', rating: 5, criedSong: 'Song' })
  assert.equal(bestShow([a, b, c]).artist, 'Cried')
  const d = show({ artist: 'CriedFav', date: '2026-11-01', rating: 5, criedSong: 'X', favorite: true }), e = show({ artist: 'CriedPlain', date: '2026-02-01', rating: 5, tags: ['Cried'] })
  assert.equal(bestShow([c, d, e]).artist, 'CriedFav')
  const f = show({ artist: 'Fav', date: '2026-12-01', rating: 5, favorite: true })
  assert.equal(bestShow([a, b, f]).artist, 'Fav')
  assert.equal(bestShow([show({ artist: 'Four', rating: 4, criedSong: 'Y', favorite: true }), a]).artist, 'Early')
  assert.equal(bestShow([show({ rating: null }), show({})]), null); assert.equal(bestShow(null), null)
  assert.equal(cried({ tags: ['cried'] }), true); assert.equal(cried({ criedSong: '  ' }), false); assert.equal(cried(null), false)
})

test('the best show of a year drives the best slide and its picture', () => {
  const r = reviewFor([show({ artist: 'X', date: '2026-02-01', rating: 5, photo: 'p/x.jpg' }), show({ artist: 'Y', date: '2026-03-01', rating: 5, criedSong: 'S', photo: 'p/y.jpg' })], 2026, opts)
  assert.equal(r.best.artist, 'Y'); assert.equal(r.bestPhoto, 'p/y.jpg')
})


test('shows group by city or country, biggest first, and the priciest and newest are found', () => {
  const a = show({ artist: 'A', date: '2026-01-01', city: 'Amsterdam', country: 'Netherlands', ticketPrice: 50 })
  const b = show({ artist: 'B', date: '2026-03-01', city: ' amsterdam ', country: 'Netherlands', ticketPrice: 120 })
  const c = show({ artist: 'C', date: '2026-02-01', city: 'Brussels', country: 'Belgium', ticketPrice: 80 })
  const d = show({ artist: 'D', date: '2026-04-01', city: '', country: '' })
  const cities = groupShows([a, b, c, d], 'city')
  assert.deepEqual(cities.map(g => [g.name, g.shows.length, g.country]), [['Amsterdam', 2, 'Netherlands'], ['Brussels', 1, 'Belgium']])
  assert.deepEqual(groupShows([a, b, c, d], 'country').map(g => [g.name, g.shows.length]), [['Netherlands', 2], ['Belgium', 1]])
  assert.deepEqual(groupShows(null, 'city'), [])
  assert.equal(priciestShow([a, b, c], x => x.ticketPrice).artist, 'B'); assert.equal(priciestShow([d], () => 0), null); assert.equal(priciestShow(null, () => 1), null)
  assert.deepEqual(newestFirst([a, c, b]).map(x => x.artist), ['B', 'C', 'A'])
})
