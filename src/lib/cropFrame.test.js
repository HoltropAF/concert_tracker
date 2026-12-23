import test from 'node:test'
import assert from 'node:assert/strict'
import { setShape, frameRect } from './cropFrame.js'

test('the square writes the list and memories positions, the wide one the show page', () => {
  const c = { x: 10, y: 20, zoom: 2 }
  assert.deepEqual(setShape(null, 'square', c), { list: c, memories: c })
  assert.deepEqual(setShape({ list: c }, 'wide', c), { list: c, detail: c })
})
test('an older single position stays for the shape you did not move', () => {
  const out = setShape({ x: 30, y: 40 }, 'wide', { x: 1, y: 2, zoom: 1 })
  assert.deepEqual(out, { _legacy: { x: 30, y: 40, zoom: 1 }, detail: { x: 1, y: 2, zoom: 1 } })
})
test('the frame fits the photo, shrinks with zoom and moves to the edges', () => {
  assert.deepEqual(frameRect({ x: 50, y: 50, zoom: 1 }, 2, 1), { left: 25, top: 0, width: 50, height: 100 })
  assert.deepEqual(frameRect({ x: 100, y: 0, zoom: 2 }, 2, 1), { left: 75, top: 0, width: 25, height: 50 })
  assert.deepEqual(frameRect({ x: 0, y: 100, zoom: 1 }, 1, 2), { left: 0, top: 50, width: 100, height: 50 })
})
