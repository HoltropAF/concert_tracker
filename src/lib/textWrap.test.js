import test from 'node:test'
import assert from 'node:assert/strict'
import { wrapText, fitLines } from './textWrap.js'

const measure = s => s.length * 10
const names = ['Best Kept Secret', 'Down The Rabbit Hole', 'Into The Great Wide Open', 'Lowlands', 'Supercalifragilisticexpialidocious Fest']

test('long names wrap and no letter is ever lost', () => {
  for (const name of names) {
    const lines = wrapText(name, 120, measure)
    assert.ok(lines.every(l => measure(l) <= 120), name)
    assert.equal(lines.join('').replace(/\s/g, ''), name.replace(/\s/g, ''))
  }
  assert.deepEqual(wrapText('Into The Great Wide Open', 120, measure), ['Into The', 'Great Wide', 'Open'])
  assert.deepEqual(wrapText('', 100, measure), [])
})

test('the size steps down until the name takes two lines, and never truncates', () => {
  const at = (s, size) => s.length * size * 0.6
  const short = fitLines('Lowlands', 600, [80, 60, 48], 2, at)
  assert.equal(short.size, 80); assert.equal(short.lines.length, 1)
  const long = fitLines('Into The Great Wide Open', 600, [80, 60, 48], 2, at)
  assert.ok(long.size < 80); assert.equal(long.lines.length, 2)
  const tiny = fitLines('Into The Great Wide Open', 100, [80, 48], 2, at)
  assert.equal(tiny.size, 48); assert.equal(tiny.lines.join('').replace(/\s/g, ''), 'IntoTheGreatWideOpen')
})

test('a smaller size is chosen rather than cutting a word in two', () => {
  const out = fitLines('KENDRICK LAMAR', 500, [80, 60], 2, (s, size) => s.length * size)
  assert.deepEqual(out, { size: 60, lines: ['KENDRICK', 'LAMAR'] })
})
