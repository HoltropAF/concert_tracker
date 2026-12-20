import test from 'node:test'
import assert from 'node:assert/strict'
import { parseImport, parseDate, buildConcert, IMPORT_PROMPT, WISHLIST_PROMPT, promptFor, parseSaleTime, FORMAT_NAME } from './aiImport.js'

const today = '2026-12-16'

test('the prompt contains the format name, the header and the rules', () => {
  assert.ok(IMPORT_PROMPT.includes(FORMAT_NAME))
  assert.ok(IMPORT_PROMPT.includes('date | artist | venue | city | country | type | rating | notes'))
  assert.match(IMPORT_PROMPT, /Never invent/)
})

test('dates: ISO, year/month/day, day-first and "14 Oct 2023"; impossible days are refused', () => {
  assert.equal(parseDate('2023-10-14'), '2023-10-14'); assert.equal(parseDate('2023/1/5'), '2023-01-05')
  assert.equal(parseDate('14-10-2023'), '2023-10-14'); assert.equal(parseDate('14.10.2023'), '2023-10-14')
  assert.equal(parseDate('14 Oct 2023'), '2023-10-14'); assert.equal(parseDate('5 September, 2022'), '2022-09-05')
  for (const bad of ['', 'soon', '2023-02-30', '2023-13-01', '31 Foo 2023', '1850-01-01', null]) assert.equal(parseDate(bad), null)
})

test('a pasted answer with a fence, header and a table is read; bad lines are explained', () => {
  const text = '```\nsettracker import v1\ndate | artist | venue | city | country | type | rating | notes\n2023-10-14 | The National | AFAS Live | Amsterdam | Netherlands | concert | 4 | Great | night\n| 2023-08-18 | Lowlands | Walibi Holland | Biddinghuizen | NL | Festival | 5 | |\n|---|---|\n- 2022-05-01 | Mitski\nnot a show\n2023-02-30 | Bad Date\n2023-01-01 | X | | | | opera\n2023-01-02 | Y | | | | | 9\n```'
  const r = parseImport(text, { status: 'past', today })
  assert.equal(r.valid.length, 3)
  assert.deepEqual(r.valid.map(x => x.show.artist), ['The National', 'Lowlands', 'Mitski'])
  assert.equal(r.valid[0].show.notes, 'Great | night'); assert.equal(r.valid[0].show.rating, 4)
  assert.equal(r.valid[1].show.type, 'festival'); assert.equal(r.valid[2].show.type, 'concert')
  assert.equal(r.errors.length, 4)
  assert.match(r.errors[0].errors[0], /at least a date and an artist/)
  assert.match(r.errors[1].errors[0], /not a date/); assert.match(r.errors[2].errors[0], /concert or festival/); assert.match(r.errors[3].errors[0], /1 to 5/)
})

test('the chosen status is checked against the dates', () => {
  const text = '2020-01-01 | Past Band\n2027-01-01 | Future Band\n2026-12-16 | Today Band'
  assert.deepEqual(parseImport(text, { status: 'past', today }).valid.map(r => r.show.artist), ['Past Band'])
  assert.deepEqual(parseImport(text, { status: 'upcoming', today }).valid.map(r => r.show.artist), ['Future Band', 'Today Band'])
  assert.equal(parseImport(text, { status: 'wishlist', today }).valid.length, 3)
  const empty = parseImport(' | Dream Band', { status: 'wishlist', today })
  assert.equal(empty.valid[0].show.date, '9999-12-31')
  assert.match(parseImport(' | Dream Band', { status: 'past', today }).errors[0].errors[0], /date is empty/)
})

test('Want to go has its own prompt and reads sale times', () => {
  assert.equal(promptFor('wishlist'), WISHLIST_PROMPT); assert.equal(promptFor('past'), IMPORT_PROMPT); assert.equal(promptFor('upcoming'), IMPORT_PROMPT)
  assert.match(WISHLIST_PROMPT, /tickets on sale/); assert.match(WISHLIST_PROMPT, /also without a date/)
  assert.equal(parseSaleTime('2027-01-08 10:00'), '2027-01-08T10:00'); assert.equal(parseSaleTime('2027-01-08T09:30'), '2027-01-08T09:30')
  assert.equal(parseSaleTime('8 Jan 2027'), '2027-01-08T10:00'); assert.equal(parseSaleTime(''), '')
  for (const bad of ['soon', '2027-01-08 25:00', '2027-02-30 10:00']) assert.equal(parseSaleTime(bad), null)
  const r = parseImport(WISHLIST_PROMPT.split('\n').filter(l => l.includes('|') && !l.startsWith('-')).join('\n') + '\n | Old Style | | | | concert | 4\n | Bad | | | | | soon', { status: 'wishlist', today })
  assert.deepEqual(r.valid.map(x => [x.show.artist, x.show.date, x.show.ticketSaleAt]), [['Stray Kids', '2027-03-14', '2027-01-08T10:00'], ['BTS', '9999-12-31', undefined], ['Old Style', '9999-12-31', undefined]])
  assert.match(r.errors[0].errors[0], /not a sale time/)
  assert.equal(buildConcert(r.valid[0].show, 'wishlist').ticketSaleAt, '2027-01-08T10:00')
  assert.equal(buildConcert(r.valid[0].show, 'upcoming').ticketSaleAt, undefined)
})

test('duplicates (already saved, or twice in the paste) are marked and left out', () => {
  const existing = [{ artist: 'the national', date: '2023-10-14' }]
  const r = parseImport('2023-10-14 | The National\n2022-01-01 | A\n2022-01-01 | a', { status: 'past', today, existing })
  assert.equal(r.duplicates.length, 2); assert.deepEqual(r.valid.map(x => x.show.artist), ['A'])
})

test('built shows match what the add form saves, with status specific fields', () => {
  const show = { date: '2023-10-14', artist: 'The National', venue: 'AFAS Live', city: 'Amsterdam', country: 'Netherlands', type: 'concert', rating: 4, notes: 'x' }
  const past = buildConcert(show, 'past'); assert.equal(past.wishlist, false); assert.equal(past.rating, 4); assert.equal(past.bookedAt, undefined)
  const up = buildConcert(show, 'upcoming', { now: new Date('2026-12-16T10:00:00Z') }); assert.equal(up.rating, null); assert.equal(up.bookedAt, '2026-12-16T10:00:00.000Z')
  const wish = buildConcert(show, 'wishlist'); assert.equal(wish.wishlist, true); assert.equal(wish.attendanceMode, 'in_person')
  assert.match(past.id, /^c-\d+-[a-z0-9]+$/); assert.equal(buildConcert(show, 'past', { id: 'x' }).id, 'x')
})

test('empty or odd input gives no rows and never throws', () => {
  for (const x of ['', null, undefined, '```\n```', '\n\n']) assert.deepEqual(parseImport(x, { status: 'past', today }).rows, [])
})
