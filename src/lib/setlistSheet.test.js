import test from 'node:test'
import assert from 'node:assert/strict'
import { sheetItems, planSheet, SHEET } from './setlistSheet.js'

const measure = (s, size) => s.length * size * 0.6
const songs = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ name: `Song ${from + i + 1}` }))
const act = (name, rows) => ({ name, songs: rows })
const flat = plan => plan.pages.flat(2)

test('items keep the order of the night with headings, notes and hearts', () => {
  const items = sheetItems([act('Bazart', [{ name: 'Goud' }]), act('Main', [{ name: 'A', info: 'remix' }, { name: 'B', sectionLabel: 'MENT' }, { name: 'C', sectionLabel: 'MENT' }, { type: 'section', label: 'Encore' }, { name: 'D', varies: true }, { type: 'section', label: '__SECTION_END__' }])], { criedSong: 'D' })
  assert.deepEqual(items.map(i => `${i.type}:${i.text}`), ['act:Bazart', 'song:Goud', 'act:Main', 'song:A', 'heading:MENT', 'song:B', 'song:C', 'heading:Encore', 'song:D ♥'])
  assert.equal(items[3].note, 'remix'); assert.equal(items[3].n, 1); assert.equal(items.at(-1).note, 'surprise')
  assert.deepEqual(sheetItems([act('Empty', [])]), [])
  assert.deepEqual(sheetItems([act('Solo', [{ name: 'X' }])]).map(i => i.type), ['song'])
})

test('a short setlist fits one column; BTS length fits one picture; a marathon splits and keeps every song', () => {
  assert.equal(planSheet(sheetItems([act('A', songs(10))]), measure).columns, 1)
  const bts = planSheet(sheetItems([act('BTS', [...songs(3), { type: 'section', label: 'Ment' }, ...songs(19, 3), { type: 'section', label: 'Ment' }])]), measure)
  assert.equal(bts.pages.length, 1)
  for (const n of [45, 90, 260]) {
    const items = sheetItems([act('A', songs(n))])
    const plan = planSheet(items, measure)
    assert.equal(flat(plan).length, items.length)
    assert.ok(plan.pages.every(p => p.length <= plan.columns))
    for (const column of plan.pages.flat()) assert.ok(column.at(-1).y + column.at(-1).height <= SHEET.height - SHEET.top - SHEET.bottom)
  }
  assert.ok(planSheet(sheetItems([act('A', songs(90))]), measure).pages.length <= 2)
})

test('a heading is not left at the bottom of a column', () => {
  for (let n = 20; n < 60; n++) {
    const plan = planSheet(sheetItems([act('A', [...songs(n), { type: 'section', label: 'Encore' }, ...songs(3, n)])]), measure)
    for (const column of plan.pages.flat()) assert.notEqual(column.at(-1).type, 'heading')
  }
})
