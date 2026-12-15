import test from 'node:test'
import assert from 'node:assert/strict'
import { makeConfetti, stepConfetti, flakeCount, makeFlakes, stepFlakes } from './particles.js'

test('confetti makes the requested number of pieces inside the screen', () => {
  const pieces = makeConfetti(40, 320, 600, () => 0.5)
  assert.equal(pieces.length, 40)
  assert.ok(pieces.every(p => p.x >= 0 && p.x <= 320 && p.y >= 0 && p.y <= 600))
})

test('confetti falls and is dropped once off screen', () => {
  let pieces = makeConfetti(10, 320, 600, () => 0.5)
  for (let i = 0; i < 400 && pieces.length; i++) pieces = stepConfetti(pieces, 1, 600)
  assert.equal(pieces.length, 0)
})

test('flake count is small on a phone and capped on a big screen', () => {
  assert.ok(flakeCount(320, 568) <= 14 + 13)
  assert.equal(flakeCount(3000, 2000), 70)
  assert.equal(flakeCount(10, 10), 14)
})

test('flakes stay on screen horizontally and wrap vertically', () => {
  const flakes = makeFlakes(20, 320, 500, () => 0.5)
  for (let i = 0; i < 2000; i++) stepFlakes(flakes, 1, 320, 500)
  assert.ok(flakes.every(f => f.x >= -5 && f.x <= 325 && f.y >= -5 && f.y <= 505))
})

import { makeWristbands, makeFireworks, stepSparks, makeHearts, stepHearts, makeBat, stepBat } from './particles.js'

test('wristband confetti are long strips', () => {
  const p = makeWristbands(10, 320, 600, () => 0.5)
  assert.equal(p.length, 10)
  assert.ok(p.every(x => x.band && x.w > x.h))
})

test('fireworks burn out, hearts leave the top, a bat crosses and ends', () => {
  let sparks = makeFireworks(320, 600, () => 0.5)
  assert.ok(sparks.length > 0)
  for (let i = 0; i < 200; i++) sparks = stepSparks(sparks, 1)
  assert.equal(sparks.length, 0)
  let hearts = makeHearts(6, 320, 600, () => 0.5)
  for (let i = 0; i < 400; i++) hearts = stepHearts(hearts, 1)
  assert.equal(hearts.length, 0)
  let bat = makeBat(320, 600, () => 0.2)
  let steps = 0
  while (bat && steps < 1000) { bat = stepBat(bat, 1, 320); steps++ }
  assert.equal(bat, null)
  assert.ok(steps < 1000)
})
