import test from 'node:test'
import assert from 'node:assert/strict'
import { drainLibraryQueue } from './drainLibraryQueue.js'
import { acknowledgeOperation } from './offlineLibrary.js'

test('a rejected record keeps its own edits ordered while unrelated records sync', async () => {
  let state = { value: [], pending: [{ id: 1, entity: 'a' }, { id: 2, entity: 'a' }, { id: 3, entity: 'b' }] }
  const attempted = []
  const acknowledge = async (operation, saved) => {
    state = acknowledgeOperation(state, 'concerts', operation, saved)
    return state
  }
  const result = await drainLibraryQueue({ state, canSync: () => true, acknowledge, save: async operation => {
    attempted.push(operation.id)
    if (operation.id === 1) throw Object.assign(new Error('Rejected row'), { code: '42501' })
    return { id: operation.entity }
  } })
  assert.deepEqual(attempted, [1, 3])
  assert.deepEqual(result.state.pending.map(item => item.id), [1, 2])
  assert.match(result.rejected.message, /Rejected row/)
  assert.deepEqual(result.state.value, [{ id: 'b' }])

  const retry = await drainLibraryQueue({ state, canSync: () => true, acknowledge, save: async operation => { attempted.push(operation.id) } })
  assert.deepEqual(attempted, [1, 3, 1, 2])
  assert.deepEqual(retry.state.pending, [])
  assert.equal(retry.rejected, null)
})

test('a connection failure pauses the queue without trying the next record', async () => {
  const attempted = []
  await assert.rejects(drainLibraryQueue({
    state: { pending: [{ id: 1, entity: 'a' }, { id: 2, entity: 'b' }] },
    canSync: () => true, acknowledge: () => assert.fail('Unexpected acknowledgement'),
    save: async operation => { attempted.push(operation.id); throw new Error('Connection lost') },
  }), /Connection lost/)
  assert.deepEqual(attempted, [1])
})
