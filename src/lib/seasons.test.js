import test from 'node:test'
import assert from 'node:assert/strict'
import { inWindow, activeSeasons, isSeasonActive, SEASONS, easterSunday, readPreview } from './seasons.js'

const d = (y, m, day) => new Date(y, m - 1, day, 12)
const ids = date => activeSeasons(date, null)

test('snow runs from 1 December through 31 January, across the new year', () => {
  assert.equal(isSeasonActive('snow', d(2026, 11, 30), null), false)
  assert.equal(isSeasonActive('snow', d(2026, 12, 1), null), true)
  assert.equal(isSeasonActive('snow', d(2027, 1, 31), null), true)
  assert.equal(isSeasonActive('snow', d(2027, 2, 1), null), false)
  assert.equal(isSeasonActive('snow', d(2027, 7, 15), null), false)
})

test('every approved season has its own window', () => {
  assert.deepEqual(SEASONS.map(s => s.id), ['snow', 'newyear', 'valentine', 'kingsday', 'easter', 'summer', 'halloween', 'sinterklaas'])
  assert.deepEqual(ids(d(2027, 1, 1)), ['snow', 'newyear'])
  assert.deepEqual(ids(d(2027, 2, 14)), ['valentine'])
  assert.deepEqual(ids(d(2027, 2, 15)), [])
  assert.deepEqual(ids(d(2027, 4, 27)), ['kingsday'])
  assert.deepEqual(ids(d(2026, 7, 4)), ['summer'])
  assert.deepEqual(ids(d(2026, 10, 24)), [])
  assert.deepEqual(ids(d(2026, 10, 25)), ['halloween'])
  assert.deepEqual(ids(d(2026, 10, 31)), ['halloween'])
  assert.deepEqual(ids(d(2026, 12, 5)), ['snow', 'sinterklaas'])
})

test('Easter follows the calendar, not a fixed date', () => {
  assert.equal(easterSunday(2026).getMonth(), 3)
  assert.equal(easterSunday(2026).getDate(), 5)
  assert.equal(easterSunday(2027).getDate(), 28)
  assert.equal(easterSunday(2027).getMonth(), 2)
  assert.ok(ids(d(2026, 4, 5)).includes('easter'))
  assert.ok(ids(d(2026, 4, 6)).includes('easter'))
  assert.ok(ids(d(2026, 3, 29)).includes('easter'))
  assert.equal(ids(d(2026, 4, 8)).includes('easter'), false)
})

test('a preview forces one season on and ignores unknown names', () => {
  assert.deepEqual(activeSeasons(d(2026, 6, 1), 'halloween'), ['summer', 'halloween'])
  assert.deepEqual(activeSeasons(d(2026, 3, 3), 'nonsense'), [])
  assert.equal(readPreview('?season=halloween'), 'halloween')
  assert.equal(readPreview('?season=../x'), null)
  assert.equal(readPreview(''), null)
})

test('a plain range inside one year, and bad dates are never active', () => {
  const summer = { start: { month: 6, day: 21 }, end: { month: 8, day: 31 } }
  assert.equal(inWindow(d(2027, 7, 4), summer), true)
  assert.equal(inWindow(d(2027, 9, 1), summer), false)
  assert.equal(inWindow(new Date('nope'), summer), false)
  assert.equal(inWindow('2027-07-04', summer), false)
})

import { SEASON_INFO } from './seasons.js'
test('every season has a name and icon for the info strip', () => {
  for (const s of SEASONS) assert.ok(SEASON_INFO[s.id]?.icon && SEASON_INFO[s.id]?.label, s.id)
})

import { seasonStatus, windowText } from './seasons.js'
const byId = id => SEASONS.find(s => s.id === id)

test('a season that is on says so and counts the days left', () => {
  const s = seasonStatus(byId('snow'), d(2026, 12, 15))
  assert.equal(s.active, true)
  assert.equal(s.endsIn, 47)
  assert.equal(windowText(s), '1 Dec – 31 Jan')
})

test('a season that is off says when it starts, also across the new year', () => {
  const s = seasonStatus(byId('halloween'), d(2026, 12, 15))
  assert.equal(s.active, false)
  assert.equal(s.from.getFullYear(), 2027)
  assert.equal(s.startsIn, Math.round((new Date(2027, 9, 25) - new Date(2026, 11, 15)) / 86400000))
  const ny = seasonStatus(byId('newyear'), d(2026, 12, 15))
  assert.equal(ny.from.getFullYear(), 2027)
  assert.equal(ny.startsIn, 17)
  assert.equal(windowText(ny), '1 Jan')
})

test('the day after a season ends the next one is a year away', () => {
  const s = seasonStatus(byId('snow'), d(2027, 2, 1))
  assert.equal(s.active, false)
  assert.equal(s.from.getFullYear(), 2027)
  assert.equal(s.from.getMonth(), 11)
})

test('Easter has its own computed window each year', () => {
  const s = seasonStatus(byId('easter'), d(2026, 12, 15))
  assert.equal(s.active, false)
  assert.equal(s.from.getFullYear(), 2027)
  const on = seasonStatus(byId('easter'), d(2026, 4, 5))
  assert.equal(on.active, true)
})

test('every season gets a status and a window text', () => {
  for (const s of SEASONS) { const st = seasonStatus(s, d(2026, 6, 15)); assert.ok(windowText(st).length > 3, s.id); assert.ok(st.active || st.startsIn > 0, s.id) }
})
