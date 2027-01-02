import test from 'node:test'
import assert from 'node:assert/strict'
import { showPhotoPaths } from './showPhotos.js'
import { validateBackup, BACKUP_FORMAT } from './completeBackup.js'

test('both pictures of a show count as in use', () => {
  assert.deepEqual(showPhotoPaths([{ photo: 'u/a.jpg', otherPhoto: 'u/b.jpg' }, {}]), ['u/a.jpg', 'u/b.jpg'])
})

test('a backup may not leave out the other picture', () => {
  assert.throws(() => validateBackup({ format: BACKUP_FORMAT, version: 1, concerts: [{ id: 'a', artist: 'A', date: '2026-01-01', otherPhoto: 'u/b.jpg' }], settings: {}, photos: [] }), /missing from the backup/)
})
