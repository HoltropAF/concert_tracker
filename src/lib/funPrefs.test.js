import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFunPrefs, effectAllowed, FUN_DEFAULTS } from './funPrefs.js'

test('defaults are all on, the secret accent is locked', () => {
  const p = parseFunPrefs(null)
  assert.deepEqual(p, FUN_DEFAULTS)
  assert.equal(p.animations && p.haptics && p.celebrations && p.seasonal, true)
  assert.equal(p.afterglow, false)
})

test('malformed storage falls back to defaults, bad values are ignored', () => {
  assert.deepEqual(parseFunPrefs('{oops'), FUN_DEFAULTS)
  const p = parseFunPrefs(JSON.stringify({ haptics: 'no', seasonal: false, extra: true }))
  assert.equal(p.haptics, true)
  assert.equal(p.seasonal, false)
  assert.equal('extra' in p, false)
})

test('system Reduce Motion switches every effect off', () => {
  for (const kind of ['animations', 'haptics', 'celebrations', 'seasonal']) {
    assert.equal(effectAllowed(kind, FUN_DEFAULTS, true), false, kind)
  }
})

test('the in-app Animations switch is the app\'s own Reduce Motion', () => {
  const prefs = { ...FUN_DEFAULTS, animations: false }
  for (const kind of ['animations', 'haptics', 'celebrations', 'seasonal']) {
    assert.equal(effectAllowed(kind, prefs, false), false, kind)
  }
})

test('each switch controls only its own effect', () => {
  assert.equal(effectAllowed('haptics', { ...FUN_DEFAULTS, haptics: false }, false), false)
  assert.equal(effectAllowed('celebrations', { ...FUN_DEFAULTS, haptics: false }, false), true)
  assert.equal(effectAllowed('seasonal', { ...FUN_DEFAULTS, celebrations: false }, false), true)
})

test('mood colours are a still wash: they follow their own switch, not Reduce Motion', () => {
  assert.equal(effectAllowed('mood', FUN_DEFAULTS, true), true)
  assert.equal(effectAllowed('mood', { ...FUN_DEFAULTS, mood: false }, false), false)
  assert.equal(effectAllowed('mood', { ...FUN_DEFAULTS, animations: false }, false), true)
})

test('muted seasons are stored as a list of ids and junk is dropped', () => {
  assert.deepEqual(parseFunPrefs(null).mutedSeasons, [])
  assert.deepEqual(parseFunPrefs(JSON.stringify({ mutedSeasons: ['snow', 5, 'halloween'] })).mutedSeasons, ['snow', 'halloween'])
  assert.deepEqual(parseFunPrefs(JSON.stringify({ mutedSeasons: 'snow' })).mutedSeasons, [])
})
