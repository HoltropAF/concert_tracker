import test from 'node:test'
import assert from 'node:assert/strict'
import { showIcons } from './showIcons.js'

const keys = (show, settings) => showIcons(show, settings).map(i => i.key)

test('a card shows the first two, or the two picked for that show', () => {
  const show = { tags: ['Cried'], ticketAddons: ['Barricade'], setlist: [{ name: 'A', varies: true }, { name: 'B', info: 'live debut' }] }
  assert.deepEqual(keys(show), ['tag:Cried', 'addon:Barricade'])
  assert.deepEqual(keys({ ...show, cardIcons: ['surprise', 'debut'] }), ['surprise', 'debut'])
  assert.deepEqual(keys({ ...show, cardIcons: [] }), [])
})

test('abroad needs a home country, and no icon can be chosen', () => {
  assert.deepEqual(keys({ country: 'Germany' }, {}), [])
  assert.deepEqual(keys({ country: 'Germany' }, { defaultCountry: 'netherlands' }), ['abroad'])
  assert.deepEqual(keys({ tags: ['Cried'] }, { tagIcons: { 'tag:Cried': '' } }), [])
})

test('the theme style adds a line drawing that follows your pick', () => {
  const [own] = showIcons({ tags: ['Cried'] }, { iconStyle: 'theme' })
  const [other] = showIcons({ tags: ['Cried'] }, { iconStyle: 'theme', tagIcons: { 'tag:Cried': '💜' } })
  assert.ok(own.line && other.line && own.line !== other.line)
  assert.equal(showIcons({ tags: ['Cried'] })[0].line, undefined)
})

test('a surprise section counts, and a sale shows only for want to go', () => {
  assert.deepEqual(keys({ setlist: [{ type: 'section', label: 'Surprise songs' }, { name: 'A' }] }), ['surprise'])
  assert.deepEqual(keys({ ticketSaleAt: '2000-01-01T10:00' }), [])
  assert.deepEqual(keys({ wishlist: true, ticketSaleAt: '2000-01-01T10:00' }), ['saleOpen'])
})
