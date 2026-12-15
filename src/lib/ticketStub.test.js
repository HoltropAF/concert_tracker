import test from 'node:test'
import assert from 'node:assert/strict'
import { tearState, readTorn, markTorn, clearTorn, ticketBack } from './ticketStub.js'

const today = '2026-12-15'

test('a show that just became attended tears once, older ones are quietly marked', () => {
  assert.equal(tearState({ id: 'a', date: '2026-12-14' }, today, new Set()), 'animate')
  assert.equal(tearState({ id: 'a', date: '2026-12-08' }, today, new Set()), 'animate')
  assert.equal(tearState({ id: 'a', date: '2026-12-07' }, today, new Set()), 'silent')
  assert.equal(tearState({ id: 'a', date: '2026-12-14' }, today, new Set(['a'])), 'none')
})

test('wishlist, upcoming, today and undated shows never tear', () => {
  for (const c of [{ id: 'w', date: '2026-12-01', wishlist: true }, { id: 'f', date: '2027-01-01' }, { id: 't', date: today }, { id: 'u' }, null]) {
    assert.equal(tearState(c, today, new Set()), 'none')
  }
})

test('torn ids are remembered per account and can be cleared', () => {
  const store = new Map()
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }
  markTorn(storage, 'a', 's1')
  assert.ok(readTorn(storage, 'a').has('s1'))
  assert.equal(readTorn(storage, 'b').size, 0)
  clearTorn(storage, 'a')
  assert.equal(readTorn(storage, 'a').size, 0)
  store.set('settracker.stubs.torn.v1:a', '{bad')
  assert.equal(readTorn(storage, 'a').size, 0)
})

test('the back lists only facts that exist', () => {
  assert.deepEqual(ticketBack({}), [])
  const lines = ticketBack({ setlist: ['A', 'B', 'C', 'D'], friends: ['Emma'], rating: 4, notes: ' Loud. ' }, 5)
  assert.deepEqual(lines.map(l => l.label), ['Setlist', 'With', 'Rating', 'Note'])
  assert.equal(lines[0].value, '4 songs: A, B, C…')
  assert.equal(ticketBack({ solo: true })[0].value, 'Just me')
})
