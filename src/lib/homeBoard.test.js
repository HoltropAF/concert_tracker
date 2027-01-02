import test from 'node:test'
import assert from 'node:assert/strict'
import { plotColumns, unfinishedShows } from './homeBoard.js'

const isPast = c => (c.endDate || c.date) < '2026-12-17'
const costOf = c => c.ticketPrice || 0
const shows = [
  { date: '2025-03-06', type: 'concert', ticketPrice: 45, rating: 4, setlist: ['Song'], photo: 'a.jpg' },
  { date: '2025-08-16', type: 'festival', ticketPrice: 110 },
  { date: '2027-10-16', type: 'concert', ticketPrice: 90 },
  { date: '2027-01-01', type: 'concert', wishlist: true },
]

test('all gives one column per year, with festivals apart and upcoming faded', () => {
  const cols = plotColumns(shows, 'all', { costOf, isPast })
  assert.deepEqual(cols.map(c => [c.label, c.count, c.spent, c.festivals, c.upcoming]), [["'25", 2, 45, 110, false], ["'27", 1, 90, 0, true]])
})

test('a year gives twelve months', () => {
  const cols = plotColumns(shows, '2025', { costOf, isPast })
  assert.equal(cols.length, 12)
  assert.equal(cols[2].count, 1)
  assert.equal(cols[7].festivals, 110)
})

test('unfinished: past shows missing something; a festival needs no setlist', () => {
  assert.deepEqual(unfinishedShows(shows, { isPast }).map(x => x.missing), [['rating']])
  assert.deepEqual(unfinishedShows(shows, { isPast, photos: true }).map(x => x.missing), [['rating', 'photo']])
})

test('a DJ set has no setlist to finish', () => {
  const show = { id: 'dj', date: '2020-01-01', type: 'concert', rating: 4, djSet: true }
  assert.deepEqual(unfinishedShows([show], { isPast: () => true }), [])
  assert.equal(unfinishedShows([{ ...show, djSet: false }], { isPast: () => true }).length, 1)
})
