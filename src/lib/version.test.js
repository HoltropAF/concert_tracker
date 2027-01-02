import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the version on screen matches package.json and the newest changelog entry', () => {
  const version = JSON.parse(read('../../package.json')).version
  assert.equal(read('../components/ConcertTracker.jsx').match(/const APP_VERSION = '([^']+)'/)[1], version)
  assert.equal(read('../../public/changelog.md').match(/^## (\S+)/m)[1], version)
})
