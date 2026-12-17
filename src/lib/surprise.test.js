import test from 'node:test'
import assert from 'node:assert/strict'
import { pickPastShow } from './surprise.js'

const shows = [
  { id: 'a', date: '2024-01-01' }, { id: 'b', date: '2025-01-01' }, { id: 'up', date: '2027-01-01' },
  { id: 'wish', date: '2023-01-01', wishlist: true }, { id: 'off', date: '2023-01-01', cancelled: true }, { id: 'none', date: '' },
]
test('only attended past shows are picked, not the one already open', () => {
  assert.equal(pickPastShow(shows, '2026-01-01', null, () => 0).id, 'a')
  assert.equal(pickPastShow(shows, '2026-01-01', null, () => 0.999).id, 'b')
  assert.equal(pickPastShow(shows, '2026-01-01', 'a', () => 0).id, 'b')
  assert.equal(pickPastShow([shows[0]], '2026-01-01', 'a').id, 'a')
  assert.equal(pickPastShow([shows[2], shows[3]], '2026-01-01'), null)
})
