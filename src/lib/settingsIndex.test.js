import test from 'node:test'
import assert from 'node:assert/strict'
import { searchSettings, SETTINGS_INDEX } from './settingsIndex.js'

test('the four Fun & motion switches can be found', () => {
  for (const q of ['animations', 'haptics', 'celebrations', 'seasonal', 'Fun & motion', 'reduce motion', 'snow', 'vibration', 'confetti']) {
    const hits = searchSettings(q)
    assert.ok(hits.some(h => h.section === 'g-fun'), q)
  }
})

test('label matches rank before keyword matches', () => {
  const hits = searchSettings('theme')
  assert.equal(hits[0].label, 'Theme & colors')
})

test('every typed word must match, case and accents ignored', () => {
  assert.equal(searchSettings('dark zebra').length, 0)
  assert.ok(searchSettings('DARK mode').length > 0)
  assert.ok(searchSettings('café'.replace('é', 'e')).length === 0)
})

test('blank queries return nothing, results are capped', () => {
  assert.deepEqual(searchSettings('   '), [])
  assert.ok(searchSettings('s').length <= 6)
})

test('every entry points at a real page', () => {
  const pages = ['logging', 'appearance', 'connections', 'offline', 'account', 'badges', 'review']
  assert.ok(SETTINGS_INDEX.every(e => pages.includes(e.page)))
})
