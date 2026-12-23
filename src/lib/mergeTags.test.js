import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeInSettings, mergeInShow, mergedName, showsWithAny, usedTags } from './mergeTags.js'

test('a show with two of the merged tags gets the new one once, also in its card icons', () => {
  const show = { id: 1, tags: ['Cried', 'Front', 'Rail'], cardIcons: ['tag:Front', 'tag:Rail'] }
  assert.deepEqual(mergeInShow(show, ['Front', 'Rail'], 'Close'), { id: 1, tags: ['Cried', 'Close'], cardIcons: ['tag:Close'] })
  const other = { id: 2, tags: ['Cried'] }
  assert.equal(mergeInShow(other, ['Front', 'Rail'], 'Close'), other)
  assert.equal(showsWithAny([show, other], ['Front', 'Rail']).length, 1)
})

test('the list keeps one new tag where the first old one was, with its icon', () => {
  assert.deepEqual(mergeInSettings(['Cried', 'Front', 'Fun', 'Rail'], { 'tag:Front': '🎁' }, ['Front', 'Rail'], 'Close', '👑'),
    { showTags: ['Cried', 'Close', 'Fun'], tagIcons: { 'tag:Close': '👑' } })
})

test('tags only on shows are listed, and the new name avoids second spellings', () => {
  assert.deepEqual(usedTags([{ tags: ['Old', 'barricade'] }], ['Cried']), ['Cried', 'Old'])
  assert.equal(mergedName('fun ', ['A', 'B'], ['A', 'B', 'Fun']), 'Fun')
  assert.equal(mergedName('cried', ['A', 'B'], ['A', 'B']), 'Cried')
  assert.equal(mergedName('New', ['Cried', 'B'], []), 'Cried')
  assert.equal(mergedName('Barricade', ['A', 'B'], []), '')
})
