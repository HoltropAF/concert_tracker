import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeBarricade } from './barricade.js'
import { showIcons } from './showIcons.js'

test('a barricade tag becomes the barricade add-on, once', () => {
  const show = mergeBarricade({ tags: ['Cried', 'barricade'], ticketAddons: ['VIP'], cardIcons: ['tag:barricade', 'addon:Barricade'] })
  assert.deepEqual(show.tags, ['Cried'])
  assert.deepEqual(show.ticketAddons, ['VIP', 'Barricade'])
  assert.deepEqual(show.cardIcons, ['addon:Barricade'])
  assert.deepEqual(showIcons(show).map(i => i.key), ['addon:Barricade'])
})

test('a show without that tag is left alone', () => {
  const show = { tags: ['Cried'] }
  assert.equal(mergeBarricade(show), show)
})
