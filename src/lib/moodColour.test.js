import test from 'node:test'
import assert from 'node:assert/strict'
import { dominantColour, moodHex, rgbToHsl } from './moodColour.js'

const pixels = (...rgbs) => Uint8ClampedArray.from(rgbs.flatMap(([r, g, b, a = 255]) => [r, g, b, a]))
const repeat = (n, px) => Array.from({ length: n }, () => px)

test('the most colourful majority wins', () => {
  const c = dominantColour(pixels(...repeat(30, [200, 30, 40]), ...repeat(10, [30, 60, 200])), 1)
  assert.ok(c.h < 20 || c.h > 340)
  assert.match(c.hex, /^#[0-9a-f]{6}$/)
})

test('grey, black, white and transparent pixels are ignored', () => {
  assert.equal(dominantColour(pixels(...repeat(20, [128, 128, 128]), ...repeat(20, [0, 0, 0]), ...repeat(20, [255, 255, 255]), ...repeat(20, [250, 10, 10, 0])), 1), null)
  const c = dominantColour(pixels(...repeat(50, [10, 10, 10]), ...repeat(3, [20, 200, 60])), 1)
  assert.ok(c.h > 100 && c.h < 160)
})

test('empty or broken input gives nothing', () => {
  assert.equal(dominantColour(new Uint8ClampedArray(0)), null)
  assert.equal(dominantColour(null), null)
  assert.equal(moodHex(null), null)
})

test('the glow colour stays readable', () => {
  for (const [r, g, b] of [[255, 0, 0], [120, 20, 20], [30, 30, 220], [250, 250, 60]]) {
    const hex = moodHex(dominantColour(pixels(...repeat(10, [r, g, b])), 1))
    const { l, s } = rgbToHsl(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16))
    assert.ok(l >= 0.4 && l <= 0.65, `${hex} l=${l}`)
    assert.ok(s >= 0.4, `${hex} s=${s}`)
  }
})
