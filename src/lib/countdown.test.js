import test from 'node:test'
import assert from 'node:assert/strict'
import { countdownFor, refreshInterval } from './countdown.js'

const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min)

test('days away, tomorrow and tonight', () => {
  const now = at(2026, 12, 15)
  assert.deepEqual(countdownFor({ date: '2026-12-25' }, now).text, 'in 10 days')
  assert.equal(countdownFor({ date: '2026-12-16' }, now).text, 'Tomorrow')
  const t = countdownFor({ date: '2026-12-15' }, now)
  assert.equal(t.text, 'Tonight!')
  assert.equal(t.glow, true)
  assert.equal(countdownFor({ date: '2026-12-25' }, now).glow, false)
})

test('tonight shows the live time left when a show time is known', () => {
  const now = at(2026, 12, 15, 17, 30)
  assert.equal(countdownFor({ date: '2026-12-15', showTime: '20:00' }, now).detail, 'in 2h 30m')
  assert.equal(countdownFor({ date: '2026-12-15', showTime: '17:45' }, now).detail, 'in 15m')
  assert.equal(countdownFor({ date: '2026-12-15', showTime: '17:00' }, now).detail, '')
  assert.equal(countdownFor({ date: '2026-12-15', showTime: 'soon' }, now).detail, '')
})

test('it flips at local midnight and across month and year ends', () => {
  assert.equal(countdownFor({ date: '2027-01-01' }, at(2026, 12, 31, 23, 59)).text, 'Tomorrow')
  assert.equal(countdownFor({ date: '2027-01-01' }, at(2027, 1, 1, 0, 1)).text, 'Tonight!')
  assert.equal(countdownFor({ date: '2027-01-01' }, at(2027, 1, 2, 0, 1)).kind, 'past')
})

test('wishlist, undated and placeholder dates have no countdown', () => {
  const now = at(2026, 12, 15)
  assert.equal(countdownFor({ date: '2027-01-01', wishlist: true }, now), null)
  assert.equal(countdownFor({}, now), null)
  assert.equal(countdownFor({ date: '9999-12-31' }, now), null)
  assert.equal(countdownFor(null, now), null)
})

test('refresh is quick only on the day', () => {
  assert.equal(refreshInterval({ date: '2000-01-01' }), 300000)
})
