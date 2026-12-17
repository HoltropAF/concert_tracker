import test from 'node:test'
import assert from 'node:assert/strict'
import { venuesNeedingPosition, readFailed, writeFailed, clearFailed, RETRY_AFTER_MS } from './venueBackfill.js'

const show = (venue, city = 'Amsterdam', extra = {}) => ({ id: venue + city, venue, city, country: 'NL', ...extra })
const now = 1_800_000_000_000
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) } }

test('only venues without a valid position are queued, once each', () => {
  const info = { Paradiso: { lat: 52.36, lng: 4.88 }, Broken: { lat: 999, lng: 0 } }
  const out = venuesNeedingPosition([show('Paradiso'), show('Melkweg'), show('Melkweg'), show('Broken'), show('Online', '', { attendanceMode: 'online' }), show('NoPlace', '', { country: '' })], [], info, {}, now)
  assert.deepEqual(out.map(v => v.name), ['Broken', 'Melkweg'])
})

test('saved want-to-visit venues are included and failed ones wait a week', () => {
  const saved = [{ name: 'Ziggo Dome', city: 'Amsterdam', country: 'NL' }]
  assert.deepEqual(venuesNeedingPosition([], saved, {}, {}, now).map(v => v.name), ['Ziggo Dome'])
  assert.deepEqual(venuesNeedingPosition([], saved, {}, { 'Ziggo Dome': now - 1000 }, now), [])
  assert.equal(venuesNeedingPosition([], saved, {}, { 'Ziggo Dome': now - RETRY_AFTER_MS - 1 }, now).length, 1)
})

test('the batch is limited and junk input is safe', () => {
  const many = Array.from({ length: 100 }, (_, i) => show('V' + i))
  assert.equal(venuesNeedingPosition(many, [], {}, {}, now, { limit: 10 }).length, 10)
  assert.deepEqual(venuesNeedingPosition(null, null, null, null, now), [])
})

test('failed lookups are remembered per account and junk reads as empty', () => {
  const s = mem()
  writeFailed(s, 'me', { A: 5 })
  assert.deepEqual(readFailed(s, 'me'), { A: 5 }); assert.deepEqual(readFailed(s, 'other'), {})
  s.setItem('settracker.geo.failed.v1:me', '[1,2]'); assert.deepEqual(readFailed(s, 'me'), {})
  s.setItem('settracker.geo.failed.v1:me', '{"A":"x","B":3}'); assert.deepEqual(readFailed(s, 'me'), { B: 3 })
  clearFailed(s, 'me'); assert.deepEqual(readFailed(s, 'me'), {})
  assert.deepEqual(readFailed(null, 'me'), {})
})
