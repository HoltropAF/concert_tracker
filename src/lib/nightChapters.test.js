import test from 'node:test'
import assert from 'node:assert/strict'
import { nightChapters } from './nightChapters.js'

const song = (name, extra = {}) => ({ name, ...extra })
const sec = (label, extra = {}) => ({ type: 'section', label, ...extra })
const act = (key, role, songs) => ({ key, name: key, role, songs })

test('support opens the night; the headliner splits into show, moment, back on stage and encore', () => {
  const rows = [song('A'), song('B'), sec('Met de trap omhoog', { sectionCategory: 'location' }), song('C'), sec('__SECTION_END__'), song('D'), sec('Encore'), song('E')]
  const out = nightChapters([act('Bazart', 'support', [song('x')]), act('Main', 'headliner', rows)])
  assert.deepEqual(out.map(c => c.kind), ['opening', 'show', 'moment', 'back', 'encore'])
  assert.deepEqual(out.map(c => c.offset), [0, 0, 2, 3, 4])
  assert.deepEqual(out.slice(1).flatMap(c => c.rows), rows)
})

test('an encore written as a label on a song also starts the encore; ments stay inside', () => {
  const rows = [song('A'), song('B', { sectionLabel: 'MENT' }), song('C', { sectionLabel: 'ENCORE' }), song('D'), sec('Final goodbye ment'), song('E')]
  const out = nightChapters([act('BTS', 'headliner', rows)])
  assert.deepEqual(out.map(c => [c.kind, c.rows.length, c.offset]), [['show', 2, 0], ['encore', 4, 2]])
  const talk = [song('A'), sec('Ment', { sectionNote: 'She told a story' }), song('B'), sec('Ment'), song('C')]
  const moments = nightChapters([act('X', 'headliner', talk)])
  assert.deepEqual(moments.map(c => [c.kind, c.cont, c.offset]), [['show', false, 0], ['moment', false, 1], ['show', true, 1]])
  assert.deepEqual(moments.flatMap(c => c.rows), talk)
})

test('no splitting when sorted by album, and empty setlists keep one chapter per act', () => {
  const rows = [song('A'), sec('Encore'), song('B')]
  assert.equal(nightChapters([act('X', 'headliner', rows)], { splitParts: false }).length, 1)
  assert.deepEqual(nightChapters([act('S', 'support', []), act('H', 'headliner', [])]).map(c => [c.kind, c.rows.length]), [['opening', 0], ['show', 0]])
  assert.deepEqual(nightChapters(null), [])
})
