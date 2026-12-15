import test from 'node:test'
import assert from 'node:assert/strict'
import { createSequenceMatcher, createTapCounter, isTypingTarget, KONAMI } from './eggs.js'

test('seven quick taps unlock, six do not', () => {
  const tap = createTapCounter(7, 1500)
  const results = Array.from({ length: 7 }, (_, i) => tap(1000 + i * 200))
  assert.deepEqual(results, [false, false, false, false, false, false, true])
})

test('a pause restarts the count and the counter resets after unlocking', () => {
  const tap = createTapCounter(3, 500)
  assert.equal(tap(0), false); assert.equal(tap(100), false)
  assert.equal(tap(1000), false) // too slow, starts over
  assert.equal(tap(1100), false); assert.equal(tap(1200), true)
  assert.equal(tap(1300), false)
})

test('the Konami code fires once, only on the full sequence', () => {
  const feed = createSequenceMatcher()
  const hits = KONAMI.map(k => feed(k))
  assert.equal(hits.filter(Boolean).length, 1)
  assert.equal(hits.at(-1), true)
  assert.equal(feed('ArrowUp'), false)
})

test('a wrong key restarts the sequence, capital letters count', () => {
  const feed = createSequenceMatcher()
  ;['ArrowUp', 'ArrowUp', 'x'].forEach(k => feed(k))
  const out = KONAMI.slice(0, -2).map(k => feed(k))
  assert.equal(out.some(Boolean), false)
  assert.equal(feed('B'), false)
  assert.equal(feed('A'), true)
})

test('typing fields are ignored', () => {
  assert.equal(isTypingTarget({ tagName: 'INPUT' }), true)
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isTypingTarget({ tagName: 'DIV' }), false)
  assert.equal(isTypingTarget(null), false)
})
