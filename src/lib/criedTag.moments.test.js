import test from 'node:test'
import assert from 'node:assert/strict'
import { setlistMoments } from './criedTag.js'

test('encores and ments can be picked, repeats numbered, end markers left out', () => {
  const part = label => ({ type: 'section', label })
  assert.deepEqual(setlistMoments([part('Ment'), 'Song', part('__SECTION_END__'), part('Ment'), part('Encore'), { name: 'x' }]), ['Ment', 'Ment 2', 'Encore'])
  assert.deepEqual(setlistMoments(undefined), [])
})
