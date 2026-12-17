import test from 'node:test'
import assert from 'node:assert/strict'
import { barPalette, shownColour, contrast } from './barPalette.js'

const ACCENTS = { violet: '#a78bfa', sky: '#38bdf8', amber: '#fb923c', rose: '#fb7185', afterglow: '#e879f9' }
const THEMES = ['purple', 'blue', 'green', 'red', 'orange', 'mono']

test('every accent, theme and mode keeps the labels, line, ring and compass readable', () => {
  const bad = []
  for (const [name, hex] of Object.entries(ACCENTS)) for (const theme of THEMES) for (const light of [false, true]) {
    const p = barPalette(hex, { light, theme })
    const see = c => shownColour(c, { light, theme })
    const checks = [['label', see(p.ic), see(p.bar), 4.5], ['active label', see(p.on), see(p.bar), 4.5], ['line', see(p.line), see(p.bar), 3], ['ring and compass', see(p.compass), see(p.btn), 3]]
    for (const [what, fg, bg, min] of checks) if (contrast(fg, bg) < min) bad.push(`${name}/${theme}/${light ? 'light' : 'dark'} ${what} ${contrast(fg, bg).toFixed(2)}`)
  }
  assert.deepEqual(bad, [])
})

test('the bar is a very dark tint in dark mode and a pale tint in light mode, following the hue', () => {
  const lum = hex => contrast(hex, '#000000')
  const see = (theme, light) => shownColour(barPalette(ACCENTS.violet, { light, theme }).bar, { light, theme })
  assert.ok(lum(see('purple', false)) < 2); assert.ok(lum(see('purple', true)) > 15)
  assert.notEqual(see('blue', false), see('green', false))
  const [r, g, b] = [1, 3, 5].map(i => parseInt(see('mono', false).slice(i, i + 2), 16))
  assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 2, 'mono bar is grey')
  const amber = shownColour(barPalette(ACCENTS.amber).bar, {})
  assert.ok(parseInt(amber.slice(1, 3), 16) > parseInt(amber.slice(5, 7), 16), 'amber bar is warm, not purple')
})

test('the active label differs from the inactive ones', () => {
  for (const light of [false, true]) { const p = barPalette(ACCENTS.violet, { light }); assert.notEqual(p.on, p.ic) }
})
