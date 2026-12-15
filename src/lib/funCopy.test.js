import test from 'node:test'
import assert from 'node:assert/strict'
import { playful, loadingLine, CELEBRATION_LINES } from './funCopy.js'

test('known toasts get a variant, everything else is left alone', () => {
  assert.equal(playful('Show saved', () => 0), 'Show saved')
  assert.notEqual(playful('Show saved', () => 0.99), 'Show saved')
  assert.equal(playful('Could not save show', () => 0.5), 'Could not save show')
  assert.equal(playful('Import finished with errors', () => 0.5), 'Import finished with errors')
})

test('picks stay inside the list even at the edges', () => {
  assert.ok(playful('Show saved', () => 1))
  assert.ok(loadingLine(() => 1))
  assert.ok(loadingLine(() => 0))
})

test('summary wording is plural-aware', () => {
  assert.equal(CELEBRATION_LINES.summary(1), 'You already earned 1 milestone.')
  assert.equal(CELEBRATION_LINES.summary(12), 'You already earned 12 milestones.')
})
