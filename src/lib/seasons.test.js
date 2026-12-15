import test from 'node:test'
import assert from 'node:assert/strict'
import { inWindow, activeSeasons, snowSeasonActive, SEASONS } from './seasons.js'

const d = (y, m, day) => new Date(y, m - 1, day, 12)

test('snow runs from 1 December through 6 January, across the new year', () => {
  assert.equal(snowSeasonActive(d(2026, 11, 30)), false)
  assert.equal(snowSeasonActive(d(2026, 12, 1)), true)
  assert.equal(snowSeasonActive(d(2026, 12, 31)), true)
  assert.equal(snowSeasonActive(d(2027, 1, 1)), true)
  assert.equal(snowSeasonActive(d(2027, 1, 6)), true)
  assert.equal(snowSeasonActive(d(2027, 1, 7)), false)
  assert.equal(snowSeasonActive(d(2027, 7, 15)), false)
})

test('a window inside one year works too, and bad dates are never active', () => {
  const summer = { start: { month: 6, day: 21 }, end: { month: 8, day: 31 } }
  assert.equal(inWindow(d(2027, 7, 4), summer), true)
  assert.equal(inWindow(d(2027, 9, 1), summer), false)
  assert.equal(inWindow(new Date('nope'), summer), false)
  assert.equal(inWindow('2027-07-04', summer), false)
})

test('only the approved snow season exists', () => {
  assert.deepEqual(SEASONS.map(s => s.id), ['snow'])
  assert.deepEqual(activeSeasons(d(2027, 3, 3)), [])
})
