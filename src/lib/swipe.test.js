import test from 'node:test'
import assert from 'node:assert/strict'
import { swipeDirection, stepIn } from './swipe.js'

const at = (x, y, t = 0) => ({ x, y, t })
test('a clear sideways swipe changes section, away from the screen edges', () => {
  assert.equal(swipeDirection(at(200, 300), at(80, 310, 200), 390), 1)
  assert.equal(swipeDirection(at(100, 300), at(240, 310, 200), 390), -1)
  assert.equal(swipeDirection(at(10, 300), at(200, 300, 200), 390), 0, 'the back gesture')
  assert.equal(swipeDirection(at(385, 300), at(200, 300, 200), 390), 0)
})
test('scrolling, small nudges and slow drags are left alone', () => {
  assert.equal(swipeDirection(at(200, 300), at(110, 420, 200), 390), 0)
  assert.equal(swipeDirection(at(200, 300), at(150, 310, 300), 390), 1, "a short, quick flick counts")
  assert.equal(swipeDirection(at(200, 300), at(180, 300, 200), 390), 0)
  assert.equal(swipeDirection(at(200, 300), at(60, 300, 1200), 390), 0)
})
test('there is no wrapping round at either end', () => {
  assert.equal(stepIn(['a', 'b'], 'a', 1), 'b'); assert.equal(stepIn(['a', 'b'], 'b', 1), null)
  assert.equal(stepIn(['a', 'b'], 'a', -1), null); assert.equal(stepIn(['a', 'b'], 'x', 1), null)
})
