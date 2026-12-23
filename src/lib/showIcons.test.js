import test from 'node:test'
import assert from 'node:assert/strict'
import { addonList, iconFor, showIcons, tagList, typeList } from './showIcons.js'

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

test('barricade is a standard add-on, whatever the saved list says', () => {
  assert.deepEqual(addonList({ ticketAddons: ['VIP'] }), ['Barricade', 'VIP'])
  assert.deepEqual(addonList({ ticketAddons: ['barricade'] }), ['barricade'])
  assert.deepEqual(keys({ ticketAddons: ['barricade'] }), ['addon:Barricade'])
})

test('VIP is a standard ticket type with the same icon as the add-on, once', () => {
  assert.deepEqual(typeList({}), ['GA', 'GC', 'Seated', 'VIP'])
  assert.deepEqual(typeList({ ticketTypes: ['vip', 'GA'] }), ['vip', 'GA'])
  assert.deepEqual(keys({ ticketType: 'VIP' }), ['addon:VIP'])
  assert.deepEqual(keys({ ticketType: 'VIP', ticketAddons: ['vip'] }), ['addon:VIP'])
})

test('a picked sale icon stays picked when the sale opens', () => {
  const show = { wishlist: true, ticketSaleAt: '2027-01-01T10:00', cardIcons: ['saleSoon'] }
  assert.deepEqual(showIcons(show, {}, new Date('2027-02-01').getTime()).map(item => item.key), ['saleOpen'])
})

test('your own add-on names get an icon, and only a chosen "No icon" hides it', () => {
  assert.equal(iconFor('addon:Early access'), '🏃')
  assert.equal(iconFor('addon:hi touch'), '✋')
  assert.equal(iconFor('addon:Splash-zone'), '💦')
  assert.equal(iconFor('addon:Lanyard'), '✨')
  assert.equal(iconFor('addon:VIP', { 'addon:VIP': '' }), '')
})

test('Cried stays a tag for a saved list without it', () => {
  assert.deepEqual(tagList({ showTags: [] }), ['Cried'])
  assert.deepEqual(tagList({ showTags: ['Birthday', 'cried'] }), ['Birthday', 'cried'])
})
