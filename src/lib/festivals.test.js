import test from 'node:test'
import assert from 'node:assert/strict'
import {
  festivalGroups, festivalName, festivalDayCount, readExtras, entryFor, setActDetail, setMemory, setTag, pruneExtras, actKey,
  editionStats, compareEditions, festivalBuddies, topActs, shareCardContent, festivalBadgeStats, bandColour, longestRun, artistsSeenBefore,
  BAND_PALETTES, BAND_TEXT, paletteId,
} from './festivals.js'
import { contrast } from './barPalette.js'
import { evaluateBadges } from './badges.js'
import { DEFAULT_SETTINGS } from './data.js'
import { validateBackup, portableSettings } from './completeBackup.js'

const today = '2026-12-15'
let n = 0
const fest = (extra = {}) => { n += 1; return { id: `f${n}`, type: 'festival', artist: 'Lowlands', date: '2023-08-18', endDate: '2023-08-20', acts: [], friends: [], ...extra } }
const act = (name, day, extra = {}) => ({ name, day, highlight: false, rating: null, ...extra })

test('editions of one festival group by name, ignoring case and spacing; newest first', () => {
  const groups = festivalGroups([
    fest({ id: 'a', date: '2022-08-19', endDate: '2022-08-21' }), fest({ id: 'b', artist: ' lowlands ', date: '2024-08-16', endDate: '2024-08-18' }),
    fest({ id: 'c', artist: 'Pinkpop', date: '2023-06-10', endDate: '2023-06-12' }), fest({ id: 'd', date: '2019-08-16' }),
  ], { today })
  assert.deepEqual(groups.map(g => g.key), ['lowlands', 'pinkpop'])
  assert.deepEqual(groups[0].editions.map(e => e.id), ['b', 'a', 'd'])
  assert.equal(groups[0].name, 'lowlands')
})

test('only attended festivals count: not wishlist, not future, not cancelled, not plain concerts', () => {
  const groups = festivalGroups([
    fest({ id: 'w', wishlist: true }), fest({ id: 'x', date: '2027-08-01' }), fest({ id: 'y', cancelled: true }),
    { id: 'z', type: 'concert', artist: 'Band', date: '2020-01-01' }, fest({ id: 'e', artist: '  ' }), fest({ id: 'ok', artist: 'Real Fest', date: '2021-07-01' }),
  ], { today })
  assert.deepEqual(groups.map(g => g.editions.map(e => e.id)), [['ok']])
})

test('day counts are inclusive and safe', () => {
  assert.equal(festivalDayCount({ date: '2023-08-18', endDate: '2023-08-20' }), 3)
  assert.equal(festivalDayCount({ date: '2023-08-18' }), 1)
  assert.equal(festivalDayCount({ date: '2023-08-18', endDate: '2023-08-10' }), 1)
  assert.equal(festivalDayCount({ date: '2023-08-18', endDate: '2024-08-18' }), 1)
  assert.equal(festivalDayCount(null), 1)
})

test('streak is the longest run of consecutive years', () => {
  assert.equal(longestRun([2019, 2022, 2023, 2024]), 3)
  assert.equal(longestRun([]), 0)
  const [g] = festivalGroups([fest({ date: '2022-08-19' }), fest({ date: '2023-08-19' }), fest({ date: '2019-08-19' })], { today })
  assert.equal(g.streak, 2)
})

test('band colour is stable per year', () => {
  assert.equal(bandColour({ date: '2023-08-18' }), bandColour({ date: '2023-01-01' }))
  assert.match(bandColour({ date: 'x' }), /^#[0-9a-f]{6}$/)
})

test('extras read defensively: junk becomes empty and never throws', () => {
  for (const junk of [null, undefined, 5, 'x', [], { f1: 5 }, { f1: { acts: 'no', memories: [], tags: 3 } }, JSON.parse('{"__proto__":{"acts":{"x":{"note":"hi"}}}}')]) {
    assert.deepEqual(readExtras(junk), {})
  }
  const raw = { f1: { acts: { '1|a': { stage: ' Alpha ', time: '25:99', note: 'x'.repeat(500) }, '2|b': { time: '14:30' }, '3|c': {} }, memories: { 1: ' Great ', x: 'bad', 2: '' }, tags: { camped: true, mud: 'yes' } } }
  const e = readExtras(raw).f1
  assert.deepEqual(Object.keys(e.acts), ['1|a', '2|b'])
  assert.equal(e.acts['1|a'].stage, 'Alpha'); assert.equal(e.acts['1|a'].time, ''); assert.equal(e.acts['1|a'].note.length, 140)
  assert.equal(e.acts['2|b'].time, '14:30')
  assert.deepEqual(e.memories, { 1: 'Great' }); assert.deepEqual(e.tags, { camped: true })
})

test('extras write immutably and drop empty entries', () => {
  const start = {}
  const a = setActDetail(start, 'f1', '1|a', { stage: 'Alpha', time: '14:30' })
  assert.deepEqual(start, {}); assert.equal(entryFor(a, 'f1').acts['1|a'].stage, 'Alpha')
  const b = setMemory(a, 'f1', 2, 'Poncho in the rain')
  assert.equal(b.f1.memories[2], 'Poncho in the rain'); assert.equal(b.f1.acts['1|a'].time, '14:30')
  const c = setTag(b, 'f1', 'mud', true); assert.equal(c.f1.tags.mud, true)
  assert.equal(setTag(c, 'f1', 'other', true).f1.tags.other, undefined)
  assert.equal(setTag(c, 'f1', 'windy', true).f1.tags.windy, true)
  assert.deepEqual(readExtras({ f1: { tags: { rain: true, heat: true, sunny: true, cold: true, windy: true, bogus: true } } }).f1.tags, { rain: true, heat: true, sunny: true, cold: true, windy: true })
  const cleared = setMemory(setActDetail(setTag({}, 'f2', 'camped', true), 'f2', '1|a', { stage: '' }), 'f2', 1, '')
  assert.equal(cleared.f2.tags.camped, true)
  assert.deepEqual(setTag(cleared, 'f2', 'camped', false), {})
  assert.equal(actKey({ name: ' Mitski ', day: 2 }), '2|mitski'); assert.equal(actKey({ name: 'A' }), '1|a')
})

test('extras of deleted shows are pruned', () => {
  const raw = { f1: { tags: { camped: true } }, gone: { tags: { mud: true } } }
  assert.deepEqual(Object.keys(pruneExtras(raw, [{ id: 'f1' }])), ['f1'])
  assert.deepEqual(pruneExtras(undefined, []), {})
})

test('edition stats: days, favourites, discoveries, stage and best day', () => {
  const e = fest({ id: 'e1', acts: [act('A', 1, { rating: 3, highlight: true }), act('B', 1, { rating: 4 }), act('C', 2, { rating: 5 }), act('D', 3), act('Old Friend', 3)] })
  const earlier = { id: 'old', type: 'concert', artist: 'Old Friend', date: '2020-01-01' }
  let ex = setActDetail({}, 'e1', actKey(e.acts[0]), { stage: 'Alpha' })
  ex = setActDetail(ex, 'e1', actKey(e.acts[1]), { stage: 'Alpha' }); ex = setActDetail(ex, 'e1', actKey(e.acts[2]), { stage: 'Bravo' })
  const s = editionStats(e, ex, { seenBefore: artistsSeenBefore([e, earlier], e, { today }) })
  assert.equal(s.days, 3); assert.equal(s.acts, 5); assert.equal(s.favourites, 1)
  assert.equal(s.discoveries, 4); assert.deepEqual(s.topStage, { name: 'Alpha', count: 2 })
  assert.equal(s.bestDay, 2); assert.equal(s.biggestDay, 2); assert.equal(s.perDay[0].avg, 3.5)
  assert.equal(editionStats(fest({}), {}).bestDay, null); assert.equal(editionStats(fest({ acts: [{ name: '' }, null] }), null).acts, 0)
})

test('acts beyond the festival length count on the last day', () => {
  const s = editionStats(fest({ acts: [act('Z', 9)] }), {})
  assert.equal(s.perDay[2].count, 1)
})

test('compare editions lists every edition oldest first with its own discoveries', () => {
  const concerts = [fest({ id: 'a', date: '2022-08-19', endDate: '2022-08-20', acts: [act('X', 1), act('Y', 2)] }), fest({ id: 'b', date: '2023-08-18', endDate: null, acts: [act('X', 1), act('Z', 1)] })]
  const [g] = festivalGroups(concerts, { today })
  const rows = compareEditions(g, {}, concerts, { today })
  assert.deepEqual(rows.map(r => [r.year, r.days, r.acts, r.discoveries]), [[2022, 2, 2, 2], [2023, 1, 2, 1]])
})

test('buddies: editions together, acts together, streak', () => {
  const [g] = festivalGroups([
    fest({ date: '2022-08-19', friends: ['Emma', 'Jesse'], acts: [act('A', 1)] }), fest({ date: '2023-08-18', friends: ['Emma'], acts: [act('A', 1), act('B', 1)] }), fest({ date: '2019-08-16', friends: [' ', 'Noor'], acts: [] }),
  ], { today })
  const b = festivalBuddies(g)
  assert.deepEqual(b.map(x => [x.name, x.editions, x.actsTogether, x.streak]), [['Emma', 2, 3, 2], ['Jesse', 1, 1, 1], ['Noor', 1, 0, 1]])
  assert.deepEqual(festivalBuddies({ editions: [] }), [])
})

test('top five: favourites first, then rating, then order', () => {
  const e = fest({ acts: [act('1', 1), act('2', 1, { rating: 5 }), act('3', 1, { highlight: true }), act('4', 1, { rating: 4 }), act('5', 1), act('6', 1), act('', 1)] })
  assert.deepEqual(topActs(e), ['3', '2', '4', '1', '5'])
  const c = shareCardContent(e)
  assert.equal(c.title, 'My Lowlands 2023'); assert.match(c.footer, /3 days · 6 acts/)
  assert.equal(shareCardContent(fest({ acts: [act('One', 1)], endDate: null })).footer, '1 day · 1 act · settracker')
})

test('festival badges: streak, big day, camper and mud come from shows plus tags', () => {
  const concerts = [fest({ id: 'a', date: '2022-08-19', acts: Array.from({ length: 5 }, (_, i) => act(`P${i}`, 1)) }), fest({ id: 'b', date: '2023-08-19' }), fest({ id: 'c', date: '2024-08-16' })]
  const extras = setTag(setTag({}, 'b', 'camped', true), 'c', 'mud', true)
  assert.deepEqual(festivalBadgeStats(concerts, extras, { today }), { festivalStreak: 3, bigFestivalDay: 5, camper: 1, mudFestival: 1 })
  const get = id => evaluateBadges(concerts, { today, festivalExtras: extras }).list.find(b => b.id === id)
  assert.equal(get('festival-streak').tier, 'silver'); assert.equal(get('big-festival-day').tier, 'bronze')
  assert.equal(get('festival-camper').earned, true); assert.equal(get('festival-mud').earned, true)
  const none = evaluateBadges(concerts, { today }).list.find(b => b.id === 'festival-camper')
  assert.equal(none.earned, false)
})

test('a library without festivals needs no extras and yields zeros', () => {
  assert.deepEqual(festivalBadgeStats([], undefined, { today }), { festivalStreak: 0, bigFestivalDay: 0, camper: 0, mudFestival: 0 })
})

test('extras survive a complete backup and are part of the defaults that Delete all restores', () => {
  assert.deepEqual(DEFAULT_SETTINGS.festivalExtras, {})
  const extras = setTag({}, 'f1', 'camped', true)
  const backup = { format: 'settracker-complete', version: 1, concerts: [], settings: { festivalExtras: extras, spotifyAccessToken: 'x' }, photos: [] }
  const out = validateBackup(backup)
  assert.deepEqual(out.settings.festivalExtras, extras); assert.equal(out.settings.spotifyAccessToken, undefined)
  assert.deepEqual(portableSettings({ festivalExtras: extras }).festivalExtras, extras)
})

test('a year at the end of the name is not part of the festival name', () => {
  assert.deepEqual(['Lowlands 2023', 'Lowlands', 'Lowlands - 2024', 'Pinkpop (2022)', '2023', 'Rock 1999 Fest'].map(festivalName), ['Lowlands', 'Lowlands', 'Lowlands', 'Pinkpop', '2023', 'Rock 1999 Fest'])
  const [g] = festivalGroups([fest({ artist: 'Lowlands 2023', date: '2023-08-18' }), fest({ artist: 'Lowlands', date: '2022-08-19' })], { today })
  assert.equal(g.editions.length, 2); assert.equal(g.name, 'Lowlands'); assert.equal(shareCardContent(g.editions[0]).title, 'My Lowlands 2023')
})

test('three wristband families: six different readable colours each, Sunset by default', () => {
  assert.deepEqual(Object.keys(BAND_PALETTES), ['sunset', 'dusk', 'meadow'])
  for (const p of Object.values(BAND_PALETTES)) {
    assert.equal(new Set(p.colours).size, 6)
    for (const c of p.colours) assert.ok(contrast(BAND_TEXT, c) >= 6, p.label + ' ' + c)
  }
  for (const bad of [undefined, null, 'neon', '__proto__', 'toString', 5]) assert.equal(paletteId(bad), 'sunset')
  assert.equal(paletteId('dusk'), 'dusk')
  const edition = { date: '2025-07-01' }
  assert.ok(BAND_PALETTES.sunset.colours.includes(bandColour(edition)))
  assert.ok(BAND_PALETTES.meadow.colours.includes(bandColour(edition, 'meadow')))
  assert.equal(DEFAULT_SETTINGS.wristbandColours, 'sunset')
})
