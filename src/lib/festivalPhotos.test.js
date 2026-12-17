import test from 'node:test'
import assert from 'node:assert/strict'
import { setDayPhoto, setCover, setMemory, festivalPhotoPaths, entryFor, readExtras, EXTRAS_KEY } from './festivals.js'

test('a day photo is kept, survives other edits and can be removed', () => {
  let extras = setDayPhoto({}, 'show', 2, 'user/a.jpg')
  extras = setMemory(extras, 'show', 2, 'Sunny')
  assert.equal(entryFor(extras, 'show').photos['2'], 'user/a.jpg')
  assert.deepEqual(festivalPhotoPaths({ [EXTRAS_KEY]: extras }), ['user/a.jpg'])
  assert.deepEqual(festivalPhotoPaths({ [EXTRAS_KEY]: extras }, new Set(['other'])), [])
  assert.deepEqual(festivalPhotoPaths({ [EXTRAS_KEY]: setDayPhoto(extras, 'show', 2, '') }), [])
  assert.deepEqual(readExtras(setDayPhoto({}, 'show', 1, '')), {})
})

test('the cover is a day that has a photo, and goes when the photo goes', () => {
  let extras = setDayPhoto(setDayPhoto({}, 'show', 1, 'a.jpg'), 'show', 2, 'b.jpg')
  extras = setCover(extras, 'show', 2)
  assert.equal(entryFor(extras, 'show').cover, 2)
  assert.equal(entryFor(setDayPhoto(extras, 'show', 2, ''), 'show').cover, undefined)
  assert.equal(entryFor(setCover(extras, 'show', 3), 'show').cover, undefined)
})
