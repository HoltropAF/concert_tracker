// * "Where you were": venue drawings described as small data, never as markup. A layout is
// * validated strictly (known keys only, numbers inside the 910 x 715 drawing, short texts),
// * turned into plain shapes by drawList, and those are painted by our own SVG and canvas code.
import { VENUE_LAYOUTS } from './stageVenues.js'

export const VIEW = { w: 910, h: 715, cx: 455, cy: 357 }
export const MAX_CODE = 8000

const ring = (w, h, r, iw, ih, ir, colours) => ({ outer: [w, h, r], inner: [iw, ih, ir], colours })
const TIERS = [ring(445, 348, 190, 392, 295, 150, [3, 5, 2]), ring(385, 288, 145, 332, 235, 108, [4, 3, 1]), ring(325, 228, 104, 276, 179, 68, [1, 0, 2])]

// * Plain drawings with a stage, standing and, where there is one, a golden circle (tone 3 is gold-ish).
const STAGE = [{ type: 'rect', x: 270, y: 40, w: 370, h: 80, r: 14 }, { type: 'text', x: 455, y: 92, text: 'STAGE', dark: true }]
const gold = (label, shape) => ({ ...shape, ...(label ? { label } : {}), tone: 6 })
const seats = shape => ({ ...shape, label: 'SEATS', tone: 1 })
const SIMPLE = {
  standing: { v: 1, name: 'Standing only', standing: [{ x: 110, y: 150, w: 690, h: 520, r: 40, label: 'STANDING' }], stage: STAGE },
  golden: {
    v: 1, name: 'Golden circle', stage: STAGE,
    blocks: [gold('GOLDEN CIRCLE', { x: 210, y: 150, w: 490, h: 150, r: 60 })],
    standing: [{ x: 110, y: 320, w: 690, h: 350, r: 40, label: 'STANDING' }],
  },
  runway: {
    v: 1, name: 'Runway and golden circle',
    // The golden circle also wraps round the sides and the end of the stage.
    blocks: [gold('', { points: [[210, 40], [700, 40], [700, 320], [620, 410], [290, 410], [210, 320]] })],
    standing: [{ x: 110, y: 440, w: 690, h: 230, r: 40, label: 'STANDING' }],
    stage: [...STAGE, { type: 'line', x1: 455, y1: 120, x2: 455, y2: 330, w: 34 }, { type: 'circle', cx: 455, cy: 345, r: 48 }, { type: 'text', x: 340, y: 250, text: 'GOLDEN', size: 20 }, { type: 'text', x: 570, y: 250, text: 'CIRCLE', size: 20 }],
  },
  seats: {
    v: 1, name: 'Standing and seats', stage: STAGE,
    blocks: [seats({ x: 20, y: 150, w: 70, h: 520, r: 14 }), seats({ x: 820, y: 150, w: 70, h: 520, r: 14 }), seats({ x: 110, y: 630, w: 690, h: 70, r: 14 }), gold('GOLDEN CIRCLE', { x: 150, y: 150, w: 610, h: 120, r: 50 })],
    standing: [{ x: 110, y: 290, w: 690, h: 320, r: 40, label: 'STANDING' }],
  },
  middle: {
    v: 1, name: 'Stage in the middle',
    blocks: [gold('', { x: 190, y: 140, w: 530, h: 60, r: 28 }), gold('', { x: 190, y: 520, w: 530, h: 60, r: 28 }), gold('', { x: 190, y: 170, w: 60, h: 380, r: 28 }), gold('', { x: 660, y: 170, w: 60, h: 380, r: 28 })],
    standing: [{ x: 40, y: 30, w: 830, h: 100, r: 36, label: 'STANDING' }, { x: 40, y: 590, w: 830, h: 100, r: 36 }, { x: 40, y: 140, w: 140, h: 440, r: 36 }, { x: 730, y: 140, w: 140, h: 440, r: 36 }],
    stage: [{ type: 'rect', x: 330, y: 260, w: 250, h: 200, r: 24 }, { type: 'text', x: 455, y: 368, text: 'STAGE', dark: true }],
  },
  field: {
    v: 1, name: 'Festival field',
    blocks: [gold('FRONT', { x: 330, y: 140, w: 250, h: 90, r: 40 })],
    standing: [{ x: 80, y: 250, w: 750, h: 420, r: 160, label: 'FIELD' }],
    stage: [{ type: 'rect', x: 205, y: 40, w: 500, h: 80, r: 14 }, { type: 'text', x: 455, y: 92, text: 'STAGE', dark: true }, { type: 'rect', x: 405, y: 540, w: 100, h: 50, r: 10 }, { type: 'text', x: 455, y: 571, text: 'SOUND', dark: true, size: 16 }],
  },
}

export const BUILT_IN = {
  ...SIMPLE,
  end: {
    v: 1, name: 'End stage', tiers: TIERS,
    standing: [{ x: 205, y: 290, w: 500, h: 232, r: 36, label: 'STANDING' }],
    stage: [
      { type: 'rect', x: 280, y: 188, w: 350, h: 74, r: 14 },
      { type: 'line', x1: 455, y1: 250, x2: 455, y2: 352, w: 22 },
      { type: 'circle', cx: 455, cy: 362, r: 26 },
      { type: 'text', x: 455, y: 231, text: 'STAGE', dark: true },
    ],
  },
  centre: {
    v: 1, name: 'BTS Paris (centre)', tiers: TIERS,
    standing: [{ x: 192, y: 190, w: 526, h: 334, r: 44 }],
    stage: [
      { type: 'text', x: 245, y: 363, text: 'STANDING' }, { type: 'text', x: 668, y: 363, text: 'STANDING' },
      ...[[430, 325, 310, 245], [495, 325, 615, 245], [430, 390, 310, 470], [495, 390, 615, 470]].map(([x1, y1, x2, y2]) => ({ type: 'line', x1, y1, x2, y2, w: 18, cap: true })),
      { type: 'rect', x: 405, y: 307, w: 114, h: 100, r: 24 }, { type: 'circle', cx: 462, cy: 357, r: 40, cut: true },
      { type: 'text', x: 462, y: 363, text: 'STAGE' },
    ],
  },
  ...VENUE_LAYOUTS,
}

// * Who a built-in drawing is for. Without an entry it suits any show.
const ONLY = { centre: { artist: /^bts$/i }, 'ziggo-end': { venue: /ziggo\s*dome/i }, 'ziggo-runway': { venue: /ziggo\s*dome/i } }
export function layoutAllowed(id, concert) {
  const rule = Object.hasOwn(ONLY, id) ? ONLY[id] : null
  if (!rule) return true
  return rule.artist ? rule.artist.test(String(concert?.artist || '').trim()) : rule.venue.test(String(concert?.venue || ''))
}
export const defaultLayout = concert => layoutAllowed('ziggo-end', concert) ? 'ziggo-end' : 'standing'

// * The choices for one show, the ones made for its venue or artist first.
export function layoutChoices(concert, added) {
  const mine = Object.keys(ONLY).filter(id => layoutAllowed(id, concert))
  const groups = []
  const venue = mine.filter(id => ONLY[id].venue), artist = mine.filter(id => ONLY[id].artist)
  if (venue.length) groups.push({ label: `For ${String(concert.venue).trim()}`, items: venue.map(id => ({ id, name: BUILT_IN[id].name })) })
  if (artist.length) groups.push({ label: `For ${String(concert.artist).trim()}`, items: artist.map(id => ({ id, name: BUILT_IN[id].name })) })
  groups.push({ label: 'General', items: [...Object.keys(BUILT_IN).filter(id => !Object.hasOwn(ONLY, id)).map(id => ({ id, name: BUILT_IN[id].name })), ...readLayouts(added).map(l => ({ id: l.id, name: l.layout.name }))] })
  return groups
}

// * The drawing a show is shown on: its chosen one, or the default when that one is not for it.
export const layoutIdFor = (concert, id) => id && layoutAllowed(id, concert) ? id : defaultLayout(concert)

// ---- strict validation ----
const fail = why => { throw new Error(why) }
const plain = (o, what) => (o && typeof o === 'object' && !Array.isArray(o)) ? o : fail(`${what} must be an object`)
const only = (o, keys, what) => { for (const k of Object.keys(o)) if (!keys.includes(k)) fail(`${what} has an unknown field "${String(k).slice(0, 20)}"`) }
const num = (v, min, max, what) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) ? Math.round(v * 10) / 10 : fail(`${what} must be a number from ${min} to ${max}`)
const word = (v, max, what) => (typeof v === 'string' && v.trim() && v.length <= max && !/[<>]/.test(v)) ? v.trim() : fail(`${what} must be a short text without < or >`)
const list = (v, max, what) => v === undefined ? [] : (Array.isArray(v) && v.length <= max) ? v : fail(`${what} must be a list of at most ${max}`)
const X = (v, what) => num(v, 0, VIEW.w, what), Y = (v, what) => num(v, 0, VIEW.h, what)

const POINTS = (v, what) => (Array.isArray(v) && v.length >= 3 && v.length <= 24) ? v.map(p => (Array.isArray(p) && p.length === 2) ? [X(p[0], `${what} x`), Y(p[1], `${what} y`)] : fail(`${what} needs pairs of x and y`)) : fail(`${what} must be 3 to 24 points`)

const SHAPES = {
  poly: s => ({ points: POINTS(s.points, 'points') }),
  rect: s => ({ x: X(s.x, 'x'), y: Y(s.y, 'y'), w: num(s.w, 1, VIEW.w, 'w'), h: num(s.h, 1, VIEW.h, 'h'), r: num(s.r ?? 0, 0, 200, 'r') }),
  circle: s => ({ cx: X(s.cx, 'cx'), cy: Y(s.cy, 'cy'), r: num(s.r, 1, 300, 'r') }),
  line: s => ({ x1: X(s.x1, 'x1'), y1: Y(s.y1, 'y1'), x2: X(s.x2, 'x2'), y2: Y(s.y2, 'y2'), w: num(s.w ?? 18, 2, 80, 'w'), ...(s.cap ? { cap: true } : {}) }),
  text: s => ({ x: X(s.x, 'x'), y: Y(s.y, 'y'), text: word(s.text, 24, 'text'), ...(s.dark ? { dark: true } : {}), ...(s.size === undefined ? {} : { size: num(s.size, 10, 48, 'size') }) }),
}
const SHAPE_KEYS = { poly: ['points'], rect: ['x', 'y', 'w', 'h', 'r'], circle: ['cx', 'cy', 'r'], line: ['x1', 'y1', 'x2', 'y2', 'w', 'cap'], text: ['x', 'y', 'text', 'dark', 'size'] }

export function validateLayout(raw) {
  const o = plain(raw, 'The layout')
  only(o, ['v', 'name', 'tiers', 'blocks', 'standing', 'stage'], 'The layout')
  if (o.v !== 1) fail('The layout needs "v": 1')
  const triple = (v, what) => (Array.isArray(v) && v.length === 3) ? [num(v[0], 10, 455, `${what} width`), num(v[1], 10, 357, `${what} height`), num(v[2], 0, 250, `${what} corner`)] : fail(`${what} must be [halfWidth, halfHeight, corner]`)
  const tiers = list(o.tiers, 6, 'tiers').map(t => {
    plain(t, 'A tier'); only(t, ['outer', 'inner', 'colours'], 'A tier')
    const outer = triple(t.outer, 'outer'), inner = triple(t.inner, 'inner')
    if (inner[0] >= outer[0] || inner[1] >= outer[1]) fail('A tier\'s inner size must be smaller than its outer size')
    const colours = t.colours === undefined ? [0, 1, 2] : (Array.isArray(t.colours) && t.colours.length === 3) ? t.colours.map(c => Math.round(num(c, 0, 5, 'colour'))) : fail('colours must be three numbers from 0 to 5')
    return { outer, inner, colours }
  })
  // A block or floor is either a rectangle or a list of points.
  const area = (s, what, extra) => {
    plain(s, what); only(s, ['x', 'y', 'w', 'h', 'r', 'points', 'label', ...extra], what)
    return { ...(s.points === undefined ? SHAPES.rect(s) : { points: POINTS(s.points, 'points') }), ...(s.label === undefined ? {} : { label: word(s.label, 24, 'label') }) }
  }
  const blocks = list(o.blocks, 90, 'blocks').map(s => ({ ...area(s, 'A seat block', ['tone']), tone: Math.round(num(s.tone ?? 1, 0, 6, 'tone')) }))
  const standing = list(o.standing, 8, 'standing').map(s => area(s, 'A standing area', []))
  const stage = list(o.stage, 40, 'stage').map(s => {
    plain(s, 'A stage piece')
    if (!Object.hasOwn(SHAPES, s.type)) fail('A stage piece needs "type": rect, circle, line, poly or text')
    only(s, ['type', 'cut', ...SHAPE_KEYS[s.type]], 'A stage piece')
    return { type: s.type, ...SHAPES[s.type](s), ...(s.cut ? { cut: true } : {}) }
  })
  if (!stage.length) fail('The layout needs at least one stage piece')
  return { v: 1, name: word(o.name, 40, 'name'), tiers, blocks, standing, stage }
}

// * The pasted "layout code": JSON, with an optional code fence around it.
export function parseLayoutCode(text) {
  const src = String(text || '').trim().replace(/^```[a-z]*\s*/i, '').replace(/```$/, '').trim()
  if (!src) fail('Paste a layout code first')
  if (src.length > MAX_CODE) fail('That layout code is too long')
  let data
  try { data = JSON.parse(src) } catch { fail('That is not a valid layout code (it should start with { and end with })') }
  return validateLayout(data)
}

// ---- layouts a person has added (settings) and the pin on a show ----
export function readLayouts(raw) {
  const out = []
  for (const item of Array.isArray(raw) ? raw.slice(0, 20) : []) {
    try { if (typeof item?.id === 'string' && /^[a-z0-9-]{1,40}$/.test(item.id) && !Object.hasOwn(BUILT_IN, item.id) && !out.some(o => o.id === item.id)) out.push({ id: item.id, layout: validateLayout(item.layout) }) } catch { /* a damaged one is skipped */ }
  }
  return out
}
export const layoutById = (id, added) => Object.hasOwn(BUILT_IN, id) ? BUILT_IN[id] : readLayouts(added).find(l => l.id === id)?.layout || BUILT_IN.end
// * The layout to draw for a show (a drawing made for someone else is never used).
export const layoutOf = (concert, added) => layoutById(layoutIdFor(concert, spotOf(concert)?.layout), added)

export function spotOf(concert) {
  const s = concert?.spot
  if (!s || typeof s !== 'object') return null
  const hasPin = Number.isFinite(s.x) && Number.isFinite(s.y)
  const out = { layout: typeof s.layout === 'string' ? s.layout : 'end', x: hasPin ? Math.max(0, Math.min(VIEW.w, s.x)) : null, y: hasPin ? Math.max(0, Math.min(VIEW.h, s.y)) : null, block: typeof s.block === 'string' ? s.block.slice(0, 30) : '', row: typeof s.row === 'string' ? s.row.slice(0, 30) : '' }
  return hasPin || out.block || out.row ? out : null
}
export const spotText = spot => spot ? [spot.block && `Block ${spot.block}`, spot.row && `row ${spot.row}`].filter(Boolean).join(', ') : ''

// * For a show without a spot yet: the layout used for the same tour, else the same venue.
export function suggestLayout(concerts, concert) {
  const key = v => String(v || '').trim().toLowerCase()
  const used = (Array.isArray(concerts) ? concerts : []).filter(c => c && c.id !== concert?.id && spotOf(c)).sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const tour = key(concert?.tour) && used.find(c => key(c.tour) === key(concert.tour) && key(c.artist) === key(concert.artist))
  const venue = key(concert?.venue) && used.find(c => key(c.venue) === key(concert.venue))
  // A drawing only carries over to a show it is meant for.
  const found = [tour, venue].map(c => spotOf(c)?.layout).find(id => id && layoutAllowed(id, concert))
  return found || defaultLayout(concert)
}

// * The map pin, drawn with its tip at 0,0 (the stored point). Placing it keeps the whole head
// * inside the drawing.
export const PIN = { path: 'M0 0C-6 -14 -21 -24 -21 -40A21 21 0 1 1 21 -40C21 -24 6 -14 0 0Z', hole: { cx: 0, cy: -40, r: 8 } }
export const placePin = (x, y) => ({ x: Math.round(Math.max(24, Math.min(VIEW.w - 24, x))), y: Math.round(Math.max(64, Math.min(VIEW.h - 3, y))) })

// ---- colours and shapes ----
function hsl(h, s, l) {
  const S = Math.max(0, Math.min(100, s)) / 100, L = Math.max(0, Math.min(100, l)) / 100
  const k = n => (n + h / 30) % 12, a = S * Math.min(L, 1 - L)
  return '#' + [0, 8, 4].map(n => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0')).join('')
}
// * `hue` is the hue you see for the chosen accent and theme; mono passes saturation 0.
export function stagePalette({ hue = 255, mono = false, light = false } = {}) {
  const k = mono ? 0 : 1
  const tone = (dh, s, l) => hsl((hue + dh + 360) % 360, s * k, l)
  return {
    tones: [tone(0, 72, 70), tone(-10, 45, 55), tone(-12, 38, 42), tone(55, 34, 66), tone(75, 68, 70), tone(-55, 40, 62), light ? '#e3bd5c' : '#e8c778'],
    background: light ? tone(0, 100, 98) : '#0c0c14',
    standing: light ? tone(0, 55, 92) : '#17172a',
    stage: light ? tone(0, 40, 20) : '#ecebff',
    onStage: light ? '#ffffff' : '#15101a',
    words: light ? tone(0, 22, 42) : '#a19fbe',
    pin: '#facc15', pinEdge: '#15101a',
  }
}

const roundRect = (x, y, w, h, r) => { const c = Math.max(0, Math.min(r, w / 2, h / 2)); return `M${x + c} ${y}H${x + w - c}A${c} ${c} 0 0 1 ${x + w} ${y + c}V${y + h - c}A${c} ${c} 0 0 1 ${x + w - c} ${y + h}H${x + c}A${c} ${c} 0 0 1 ${x} ${y + h - c}V${y + c}A${c} ${c} 0 0 1 ${x + c} ${y}Z` }
const circle = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`
const centred = ([w, h, r]) => roundRect(VIEW.cx - w, VIEW.cy - h, 2 * w, 2 * h, r)

// * Plain shapes: { d, fill } | { d, stroke, width } | { text, x, y, fill }, optionally inside a `clip` path.
export function drawList(layout, palette) {
  const out = []
  const { cx, cy } = VIEW
  ;(layout.tiers || []).forEach((t, i) => {
    const clip = { id: `ring${i}`, d: centred(t.outer) + centred(t.inner) }
    const [W, H, R] = t.outer, [w, h] = t.inner, [corner, long, short] = t.colours
    out.push({ clip, d: roundRect(cx - W, cy - H, 2 * W, 2 * H, 0), fill: palette.tones[corner] })
    out.push({ clip, d: roundRect(cx - W + R, cy - H, 2 * Math.max(0, W - R), 2 * H, 0), fill: palette.tones[long] })
    out.push({ clip, d: roundRect(cx - W, cy - H + R, 2 * W, 2 * Math.max(0, H - R), 0), fill: palette.tones[short] })
    let lines = ''
    for (let n = 0; n <= 12; n++) { const x = cx - W + R + n * (2 * (W - R)) / 12; lines += `M${x} ${cy - H}v${H - h}M${x} ${cy + h}v${H - h}` }
    for (let n = 0; n <= 8; n++) { const y = cy - H + R + n * (2 * (H - R)) / 8; lines += `M${cx - W} ${y}h${W - w}M${cx + w} ${y}h${W - w}` }
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let n = 0; n <= 3; n++) { const a = n * Math.PI / 6; lines += `M${cx + sx * (W - R)} ${cy + sy * (H - R)}l${Math.round(sx * Math.cos(a) * 400)} ${Math.round(sy * Math.sin(a) * 400)}` }
    out.push({ clip, d: lines, stroke: palette.background, width: 3 })
  })
  const shape = s => s.points ? `M${s.points.map(p => p.join(' ')).join('L')}Z` : roundRect(s.x, s.y, s.w, s.h, s.r)
  const middle = s => s.points ? [0, 1].map(k => Math.round(s.points.reduce((sum, p) => sum + p[k], 0) / s.points.length)) : [s.x + s.w / 2, s.y + s.h / 2]
  for (const s of layout.blocks || []) {
    const fill = palette.tones[s.tone]
    // A round-cornered edge in the block's own colour softens the corners.
    out.push({ d: shape(s), fill, stroke: fill, width: 6, join: 'round' })
    if (s.label) { const [x, y] = middle(s); out.push({ text: s.label, x, y: y + 8, size: s.label.length > 3 ? 18 : 24, fill: [1, 2, 5].includes(s.tone) ? '#ffffff' : '#15101a' }) }
  }
  for (const s of layout.standing) {
    out.push({ d: shape(s), fill: palette.standing, stroke: palette.words, width: 2, join: 'round' })
    if (s.label) {
      // The word sits near the front edge of a rectangle, away from the stage pieces.
      const [x, y] = s.points ? [middle(s)[0], Math.max(...s.points.map(p => p[1])) - 22] : [s.x + s.w / 2, s.y + s.h - 24]
      out.push({ text: s.label, x, y, size: 22, fill: palette.words })
    }
  }
  for (const s of layout.stage) {
    const fill = s.cut ? palette.background : palette.stage
    if (s.type === 'rect') out.push({ d: roundRect(s.x, s.y, s.w, s.h, s.r), fill })
    else if (s.type === 'poly') out.push({ d: shape(s), fill, stroke: fill, width: 6, join: 'round' })
    else if (s.type === 'circle') out.push({ d: circle(s.cx, s.cy, s.r), fill })
    else if (s.type === 'line') {
      out.push({ d: `M${s.x1} ${s.y1}L${s.x2} ${s.y2}`, stroke: fill, width: s.w })
      if (s.cap) { const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) || 1, ex = (s.x2 - s.x1) / len, ey = (s.y2 - s.y1) / len; out.push({ d: `M${Math.round(s.x2 - ex * 30)} ${Math.round(s.y2 - ey * 30)}L${s.x2} ${s.y2}`, stroke: fill, width: s.w + 10 }) }
    } else out.push({ text: s.text, x: s.x, y: s.y, size: s.size, fill: s.dark ? palette.onStage : s.text === 'STANDING' ? palette.words : palette.stage })
  }
  return out
}
