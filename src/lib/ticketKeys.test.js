import test from 'node:test'
import assert from 'node:assert/strict'
import { readTicketKey, ticketKey } from './ticketKeys.js'

test('a stored ticket keeps its id, kind and name, also with unusual characters', () => {
  for (const file of [{ id: 'a-1', name: 'Kaartje Angèle (2) ~ vak B.pdf' }, { id: 'b', name: 'map.png', kind: 'seatmap' }]) {
    const key = ticketKey(file)
    assert.match(key, /^[A-Za-z0-9~_-]+$/)
    assert.deepEqual(readTicketKey(key), file)
  }
  assert.equal(readTicketKey('something.jpg'), null)
})
