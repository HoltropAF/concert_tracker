import test from 'node:test'
import assert from 'node:assert/strict'
import { BUILT_IN, validateLayout, parseLayoutCode, readLayouts, layoutById, spotOf, spotText, suggestLayout, stagePalette, drawList, placePin, layoutAllowed, layoutChoices, layoutIdFor, layoutOf, defaultLayout } from './stageLayout.js'
import { DEFAULT_SETTINGS } from './data.js'
import { validateBackup } from './completeBackup.js'

const mine = { v: 1, name: 'Club', stage: [{ type: 'rect', x: 300, y: 80, w: 300, h: 80 }] }
const code = o => JSON.stringify(o)

test('the built-in layouts pass the same validation as added ones', () => {
  for (const layout of Object.values(BUILT_IN)) assert.deepEqual(validateLayout(JSON.parse(code(layout))).stage.length, layout.stage.length)
  assert.ok(['standing', 'golden', 'runway', 'seats', 'middle', 'field', 'end'].every(id => Object.hasOwn(BUILT_IN, id)))
})

test('a layout code is read, with or without a code fence', () => {
  assert.equal(parseLayoutCode('```json\n' + code(mine) + '\n```').name, 'Club')
  assert.equal(parseLayoutCode(code(mine)).stage[0].r, 0)
})

test('anything unexpected is refused: markup, unknown fields, wild numbers, too much', () => {
  const bad = [
    '', 'not json', '<svg onload=alert(1)>', code([1]), code({ ...mine, v: 2 }), code({ ...mine, svg: '<path/>' }),
    code({ ...mine, name: '<img src=x>' }), code({ ...mine, stage: [] }), code({ ...mine, stage: [{ type: 'path', d: 'M0 0' }] }),
    code({ ...mine, stage: [{ type: 'rect', x: 0, y: 0, w: 10, h: 10, onclick: 'x' }] }), code({ ...mine, stage: [{ type: 'rect', x: -1, y: 0, w: 10, h: 10 }] }),
    code({ ...mine, stage: [{ type: 'rect', x: '1', y: 0, w: 10, h: 10 }] }), code({ ...mine, stage: [{ type: '__proto__' }] }),
    code({ ...mine, tiers: [{ outer: [100, 100, 10], inner: [200, 50, 5] }] }), code({ ...mine, standing: Array(9).fill({ x: 0, y: 0, w: 1, h: 1 }) }), 'x'.repeat(9000),
  ]
  for (const b of bad) assert.throws(() => parseLayoutCode(b), Error, b.slice(0, 60))
})

test('added layouts are read defensively and unknown ids fall back to the end stage', () => {
  const added = [{ id: 'club', layout: mine }, { id: 'end', layout: mine }, { id: 'BAD ID', layout: mine }, { id: 'broken', layout: { v: 1 } }, null]
  assert.deepEqual(readLayouts(added).map(l => l.id), ['club'])
  assert.equal(layoutById('club', added).name, 'Club'); assert.equal(layoutById('nope', added).name, 'End stage')
  assert.equal(layoutById('__proto__', added).name, 'End stage'); assert.deepEqual(readLayouts('x'), [])
})

test('the pin on a show is read safely', () => {
  assert.equal(spotOf({}), null); assert.equal(spotOf({ spot: { x: 'a' } }), null)
  assert.deepEqual(spotOf({ spot: { x: 9999, y: -4, layout: 'centre', block: '112' } }), { layout: 'centre', x: 910, y: 0, block: '112', row: '' })
  assert.equal(spotText(spotOf({ spot: { block: '112', row: '9' } })), 'Block 112, row 9')
  assert.equal(spotOf({ spot: { block: 'A' } }).x, null)
})

test('the pin is kept in drawing units, so a point read off the 910 x 715 drawing carries over', () => {
  assert.deepEqual(spotOf({ spot: { layout: 'centre', x: 482, y: 280 } }), { layout: 'centre', x: 482, y: 280, block: '', row: '' })
  const floor = BUILT_IN.centre.standing[0], stage = BUILT_IN.centre.stage.find(s => s.type === 'rect')
  assert.ok(482 > floor.x && 482 < floor.x + floor.w && 280 > floor.y && 280 < stage.y)
})

test('the layout is reused from the same tour, else the same venue', () => {
  const c = (id, artist, tour, venue, layout, date = '2025-01-01') => ({ id, artist, tour, venue, date, spot: layout ? { layout, x: 1, y: 1 } : undefined })
  const all = [c('1', 'BTS', 'Arirang', 'Stade', 'centre'), c('2', 'X', 'Other', 'Ziggo', 'club')]
  assert.equal(suggestLayout(all, c('n', 'BTS', 'Arirang', 'Wembley')), 'centre')
  assert.equal(suggestLayout(all, c('n', 'Y', '', 'Ziggo')), 'club')
  assert.equal(suggestLayout(all, c('n', 'Y', '', 'Nowhere')), 'standing')
})

test('shapes and colours: every built-in draws, mono is grey, hues follow the accent', () => {
  for (const layout of Object.values(BUILT_IN)) {
    const shapes = drawList(layout, stagePalette({ hue: 200 }))
    assert.ok(shapes.length > 3)
    assert.ok(shapes.every(s => s.text !== undefined || /^[MHVALZhvlm0-9 .\-]+$/i.test(s.d)))
  }
  assert.notEqual(stagePalette({ hue: 0 }).tones[0], stagePalette({ hue: 200 }).tones[0])
  const grey = stagePalette({ mono: true }).tones[0]; assert.equal(grey.slice(1, 3), grey.slice(3, 5))
  assert.notEqual(stagePalette({ light: true }).background, stagePalette({}).background)
})

test('added layouts and pins are in the complete backup and Delete all resets them', () => {
  assert.deepEqual(DEFAULT_SETTINGS.stageLayouts, [])
  const out = validateBackup({ format: 'settracker-complete', version: 1, concerts: [{ id: 'a', artist: 'A', date: '2025-01-01', spot: { x: 1, y: 2 } }], settings: { stageLayouts: [{ id: 'club', layout: mine }] }, photos: [] })
  assert.deepEqual(out.concerts[0].spot, { x: 1, y: 2 }); assert.equal(out.settings.stageLayouts[0].id, 'club')
})

test('placing the pin keeps its whole head inside the drawing', () => {
  assert.deepEqual(placePin(482, 280), { x: 482, y: 280 })
  assert.deepEqual(placePin(-50, 0), { x: 24, y: 64 })
  assert.deepEqual(placePin(2000, 2000), { x: 886, y: 712 })
})

test('the BTS drawing is only for BTS, the Ziggo Dome ones only for that hall', () => {
  const bts = { artist: 'BTS', venue: 'Stade de France' }, other = { artist: 'Muse', venue: 'Stade de France' }, ziggo = { artist: 'Muse', venue: 'Ziggo Dome' }
  assert.equal(layoutAllowed('centre', bts), true); assert.equal(layoutAllowed('centre', other), false)
  assert.equal(layoutAllowed('ziggo-end', ziggo), true); assert.equal(layoutAllowed('ziggo-end', other), false)
  assert.equal(defaultLayout(ziggo), 'ziggo-end'); assert.equal(defaultLayout(bts), 'standing')
  assert.equal(layoutIdFor(other, 'centre'), 'standing')
  assert.equal(layoutOf({ ...other, spot: { layout: 'centre', x: 1, y: 2 } }).name, 'Standing only')
  assert.equal(suggestLayout([{ id: 'a', ...bts, date: '2025-01-01', spot: { layout: 'centre', x: 1, y: 1 } }], { id: 'n', ...other }), 'standing')
  const groups = layoutChoices(ziggo, [])
  assert.equal(groups[0].label, 'For Ziggo Dome')
  assert.ok(!groups.flatMap(g => g.items).some(i => i.id === 'centre'))
  assert.equal(layoutChoices(bts, [])[0].label, 'For BTS')
})

test('every built-in drawing stays inside the picture and is valid', () => {
  for (const [id, layout] of Object.entries(BUILT_IN)) assert.doesNotThrow(() => validateLayout(JSON.parse(JSON.stringify(layout))), id)
})
