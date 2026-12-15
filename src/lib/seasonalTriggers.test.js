import test from 'node:test'
import assert from 'node:assert/strict'
import { newFestivalIds, festivalIds, onceKey, readSeen, markSeen, clearSeen } from './seasonalTriggers.js'

test('only festivals that are new and not on the wishlist count', () => {
  const before = festivalIds([{ id: 'a', type: 'festival' }, { id: 'c', type: 'concert' }])
  const now = [{ id: 'a', type: 'festival' }, { id: 'b', type: 'festival' }, { id: 'c', type: 'concert' }, { id: 'd', type: 'festival', wishlist: true }, { id: 'e', type: 'concert' }, null]
  assert.deepEqual(newFestivalIds(before, now), ['b'])
  assert.deepEqual(newFestivalIds(new Set(), undefined), [])
})

test('once-a-year surprises fire once per year and account', () => {
  const store = new Map()
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }
  const k = onceKey('newyear', new Date(2027, 0, 1))
  assert.equal(k, 'newyear:2027')
  assert.equal(markSeen(storage, 'a', k), true)
  assert.equal(markSeen(storage, 'a', k), false)
  assert.equal(markSeen(storage, 'b', k), true)
  assert.equal(markSeen(storage, 'a', onceKey('newyear', new Date(2028, 0, 1))), true)
  clearSeen(storage, 'a')
  assert.deepEqual(readSeen(storage, 'a'), {})
  assert.equal(markSeen(storage, 'a', k), true)
})

test('broken storage never throws', () => {
  const storage = { getItem: () => '{bad', setItem: () => { throw new Error('full') } }
  assert.deepEqual(readSeen(storage, 'a'), {})
  assert.doesNotThrow(() => markSeen(storage, 'a', 'x'))
})
