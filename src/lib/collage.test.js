import test from 'node:test'
import assert from 'node:assert/strict'
import { setlistCells } from './collage.js'

test('a short setlist fills the columns in order', () => {
  const cols = setlistCells(['A', 'B', 'C', 'D', 'E'], 2, 9)
  assert.deepEqual(cols, [['1. A', '2. B', '3. C'], ['4. D', '5. E']])
})

test('a long setlist is cut with a "+N more" line', () => {
  const songs = Array.from({ length: 30 }, (_, i) => `S${i}`)
  const cols = setlistCells(songs, 2, 9)
  const lines = cols.flat()
  assert.equal(lines.length, 18)
  assert.equal(lines.at(-1), '+13 more')
})

test('exactly full is not cut, empty and odd data are safe', () => {
  assert.equal(setlistCells(Array.from({ length: 18 }, (_, i) => `S${i}`), 2, 9).flat().length, 18)
  assert.deepEqual(setlistCells([], 2, 9), [])
  assert.deepEqual(setlistCells(undefined), [])
  assert.deepEqual(setlistCells([{ name: 'Obj' }, '', null, { x: 1 }], 2, 9), [['1. Obj']])
})
