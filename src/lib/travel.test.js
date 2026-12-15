import test from 'node:test'
import assert from 'node:assert/strict'
import { haversineKm, travelSummary } from './travel.js'

const today = '2026-12-15'
const ams = { lat: 52.37, lng: 4.9 }, ber = { lat: 52.52, lng: 13.4 }, par = { lat: 48.86, lng: 2.35 }

test('distances between known cities are close to the real thing', () => {
  assert.ok(Math.abs(haversineKm(ams, ber) - 577) < 15)
  assert.ok(Math.abs(haversineKm(ams, par) - 430) < 15)
  assert.equal(Math.round(haversineKm(ams, ams)), 0)
})

test('shows are chained in date order, whatever the order in the list', () => {
  const info = { A: ams, B: ber, C: par }
  const list = [{ id: '3', venue: 'C', date: '2020-03-01' }, { id: '1', venue: 'A', date: '2020-01-01' }, { id: '2', venue: 'B', date: '2020-02-01' }]
  const r = travelSummary(list, info, { today })
  assert.equal(r.hops, 2)
  assert.ok(Math.abs(r.km - (577 + 878)) < 40)
})

test('the same venue twice in a row adds nothing, unknown venues are counted as missing', () => {
  const info = { A: ams, B: ber }
  const list = [{ id: '1', venue: 'A', date: '2020-01-01' }, { id: '2', venue: 'A', date: '2020-01-02' }, { id: '3', venue: 'Nowhere', date: '2020-01-03' }, { id: '4', venue: 'B', date: '2020-01-04' }]
  const r = travelSummary(list, info, { today })
  assert.equal(r.hops, 1)
  assert.equal(r.missing, 1)
  assert.equal(r.counted, 3)
})

test('wishlist, future, online, undated and bad coordinates are ignored', () => {
  const info = { A: ams, B: ber, Bad: { lat: 'x', lng: 200 } }
  const list = [
    { id: '1', venue: 'A', date: '2020-01-01' }, { id: '2', venue: 'B', date: '2027-01-01' }, { id: '3', venue: 'B', date: '2020-02-01', wishlist: true },
    { id: '4', venue: 'B', date: '2020-02-02', attendanceMode: 'online' }, { id: '5', venue: 'B' }, { id: '6', venue: 'Bad', date: '2020-03-01' },
  ]
  const r = travelSummary(list, info, { today })
  assert.equal(r.km, 0)
  assert.equal(r.missing, 1)
})

test('empty input is safe', () => {
  assert.deepEqual(travelSummary([], {}, { today }), { km: 0, hops: 0, missing: 0, counted: 0, farthest: 0 })
  assert.equal(travelSummary(undefined, undefined, { today }).km, 0)
})
