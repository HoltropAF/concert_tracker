import test from 'node:test'
import assert from 'node:assert/strict'
import { insertMoment, SECTION_END } from './setlistRows.js'

const labels = rows => rows.map(r => typeof r === 'string' ? r : r.label)

test('a ment is closed at once so later songs keep no heading', () => {
  assert.deepEqual(labels(insertMoment(['a', 'b'], 0, 'Ment')), ['a', 'Ment', SECTION_END, 'b'])
})

test('an encore holds the songs after it', () => {
  assert.deepEqual(labels(insertMoment(['a', 'b'], 0, 'Encore')), ['a', 'Encore', 'b'])
})
