import test from 'node:test'
import assert from 'node:assert/strict'
import { rankFaves, moveFave } from './faveRank.js'

const f = (id, date) => ({ id, date })
const faves = [f('a', '2022-01-01'), f('b', '2023-01-01'), f('c', '2024-01-01')]

test('faves without a ranking keep the old order, oldest first', () => {
  assert.deepEqual(rankFaves([faves[2], faves[0], faves[1]], []).map(c => c.id), ['a', 'b', 'c'])
})
test('your ranking decides, and a new fave goes below the ranked ones', () => {
  assert.deepEqual(rankFaves(faves, ['c', 'a']).map(c => c.id), ['c', 'a', 'b'])
  assert.deepEqual(rankFaves(faves, ['gone', 'b']).map(c => c.id), ['b', 'a', 'c'], 'ids of removed faves are ignored')
})
test('moving a fave swaps it with its neighbour and stops at the ends', () => {
  assert.deepEqual(moveFave(faves, 'b', -1), ['b', 'a', 'c'])
  assert.deepEqual(moveFave(faves, 'b', 1), ['a', 'c', 'b'])
  assert.deepEqual(moveFave(faves, 'a', -1), ['a', 'b', 'c'])
  assert.deepEqual(moveFave(faves, 'c', 1), ['a', 'b', 'c'])
  assert.deepEqual(moveFave(faves, 'x', 1), ['a', 'b', 'c'])
})
