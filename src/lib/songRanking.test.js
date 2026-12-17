import test from 'node:test'
import assert from 'node:assert/strict'
import { byMostSeen, songRank } from './songRanking.js'

test('the song seen most often comes first, even when another song is from a top-rated show', () => {
  const songs = [{ name: 'B', count: 3, topRated: true }, { name: 'A', count: 5 }, { name: 'C', count: 1, criedFor: true }]
  assert.deepEqual([...songs].sort(byMostSeen).map(s => s.name), ['A', 'B', 'C'])
})

test('ties go to cried-at, then top-rated, then A-Z', () => {
  const songs = [{ name: 'D', count: 2 }, { name: 'C', count: 2, topRated: true }, { name: 'B', count: 2, criedFor: true }, { name: 'A', count: 2 }]
  assert.deepEqual([...songs].sort(byMostSeen).map(s => s.name), ['B', 'C', 'A', 'D'])
  assert.equal(songRank({ criedFor: true, topRated: true }), 3)
})
