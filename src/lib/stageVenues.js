// * Built-in venue drawings, redrawn in the app's own style from seating plans: blocks of seats,
// * standing floors and stages as plain points in the 910 x 715 drawing. No artwork is copied.

const round = n => Math.round(n)
// * A converter from the coordinates of a plan to the drawing.
const scale = (x0, y0, k, dx, dy) => ({
  poly: list => list.map(([x, y]) => [round((x - x0) * k + dx), round((y - y0) * k + dy)]),
  box: (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => [round((x - x0) * k + dx), round((y - y0) * k + dy)]),
})
const stageText = (x, y, text = 'STAGE') => ({ type: 'text', x, y, text, dark: true, size: 24 })

// ---- Ziggo Dome: stage on the left, floor, lower ring 101-112, upper ring 201-214, cut corners ----
const z = scale(97, 114, 1.5, 120, 24)
const block = (label, tone, points) => ({ label, tone, points })
const ZIGGO_SEATS = [
  block('201', 2, z.box(113, 129, 170, 190)), block('202', 2, z.box(172, 129, 255, 190)), block('203', 2, z.box(257, 129, 345, 190)), block('204', 2, z.box(347, 129, 435, 190)),
  block('205', 2, z.poly([[437, 129], [512, 129], [538, 154], [500, 190], [437, 190]])),
  block('206', 2, z.poly([[502, 192], [540, 158], [556, 174], [556, 251], [497, 251], [497, 196]])),
  block('207', 2, z.box(497, 254, 556, 341)), block('208', 2, z.box(497, 343, 556, 430)),
  block('209', 2, z.poly([[497, 433], [556, 433], [556, 505], [540, 521], [497, 480]])),
  block('210', 2, z.poly([[437, 495], [493, 495], [536, 525], [510, 555], [437, 555]])),
  block('211', 2, z.box(347, 495, 435, 555)), block('212', 2, z.box(257, 495, 345, 555)), block('213', 2, z.box(172, 495, 255, 555)), block('214', 2, z.box(113, 495, 170, 555)),
  block('101', 1, z.box(113, 200, 154, 250)), block('102', 1, z.box(156, 200, 221, 256)), block('103', 1, z.box(223, 200, 288, 256)), block('104', 1, z.box(290, 200, 356, 256)),
  block('105', 1, z.poly([[358, 200], [390, 200], [429, 237], [429, 270], [373, 270], [373, 256], [358, 256]])),
  block('106', 1, z.box(373, 273, 429, 340)), block('107', 1, z.box(373, 342, 429, 409)),
  block('108', 1, z.poly([[373, 412], [429, 412], [429, 447], [392, 484], [358, 484], [358, 428], [373, 428]])),
  block('109', 1, z.box(290, 428, 356, 484)), block('110', 1, z.box(223, 428, 288, 484)), block('111', 1, z.box(156, 428, 221, 484)), block('112', 1, z.box(113, 434, 154, 484)),
]
const ZIGGO_END = {
  v: 1, name: 'Ziggo Dome: end stage', blocks: ZIGGO_SEATS,
  standing: [{ points: z.box(160, 275, 357, 413), label: 'STANDING' }],
  stage: [{ type: 'poly', points: z.box(92, 275, 147, 413) }, { ...stageText(...z.poly([[119.5, 349]])[0]), size: 18 }],
}
// The runway plan uses its own coordinates; these turn them into the same plan as above.
const r = scale(32, 15, 1, 0, 0)
const run = list => z.poly(r.poly(list).map(([x, y]) => [round(x * 0.987 + 113), round(y * 1.007 + 128)]))
const ZIGGO_RUNWAY = {
  v: 1, name: 'Ziggo Dome: runway and Golden Circle',
  blocks: [
    ...ZIGGO_SEATS,
    block('GOLD', 3, run([[78, 157], [149, 157], [149, 191], [180, 191], [180, 212], [114, 212], [114, 216], [99, 216], [99, 199], [78, 181]])),
    block('GOLD', 3, run([[78, 298], [149, 298], [149, 266], [180, 266], [180, 247], [114, 247], [114, 243], [99, 243], [99, 260], [78, 278]])),
  ],
  standing: [{ points: run([[154, 157], [277, 157], [277, 298], [154, 298], [154, 272], [188, 272], [188, 187], [154, 187]]), label: 'STANDING' }],
  stage: [
    { type: 'poly', points: run([[34, 191], [80, 191], [80, 219], [118, 219], [118, 214], [156, 214], [156, 246], [118, 246], [118, 240], [80, 240], [80, 268], [34, 268]]) },
    stageText(...run([[57, 232]])[0]),
  ],
}

// ---- Seating bent around the floor: a run of blocks along a line, as thick as the ring is deep ----
function ringAlong(path, depth, counts, tone) {
  const out = []
  for (let s = 0; s + 1 < path.length; s++) {
    const [ax, ay] = path[s], [bx, by] = path[s + 1]
    const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, nx = uy * depth, ny = -ux * depth
    const n = counts[s], gap = 5
    for (let i = 0; i < n; i++) {
      const from = (len * i) / n + gap, to = (len * (i + 1)) / n - gap
      const a = [ax + ux * from, ay + uy * from], b = [ax + ux * to, ay + uy * to]
      out.push({ tone, points: [a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]].map(([x, y]) => [round(x), round(y)]) })
    }
  }
  return out
}

// ---- Arena: stage at the top, runway into a U-shaped pit, seats in a horseshoe ----
const HORSESHOE = (side, bottom, cut) => [[455 - side, 110], [455 - side, bottom - cut], [455 - side + cut, bottom], [455 + side - cut, bottom], [455 + side, bottom - cut], [455 + side, 110]]
const ARENA_U = {
  v: 1, name: 'Arena: runway into a U pit',
  blocks: [
    ...ringAlong(HORSESHOE(204, 560, 95), 50, [5, 1, 4, 1, 5], 1),
    ...ringAlong(HORSESHOE(262, 620, 120), 50, [5, 1, 4, 1, 5], 3),
    ...ringAlong(HORSESHOE(320, 680, 145), 50, [5, 1, 4, 1, 5], 2),
  ],
  standing: [{ points: [[335, 150], [401, 150], [401, 285], [434, 335], [476, 335], [509, 285], [509, 150], [575, 150], [575, 420], [530, 455], [380, 455], [335, 420]], label: 'STANDING' }],
  stage: [
    { type: 'poly', points: [[343, 16], [567, 16], [567, 118], [539, 118], [539, 144], [371, 144], [371, 118], [343, 118]] },
    { type: 'line', x1: 455, y1: 140, x2: 455, y2: 252, w: 42 },
    { type: 'poly', points: [[455, 222], [500, 267], [455, 312], [410, 267]] },
    stageText(455, 76),
    { type: 'rect', x: 367, y: 478, w: 176, h: 36, r: 8 }, stageText(455, 504, 'DESK'),
  ],
}

// ---- Arena: an S-shaped stage in the middle, six standing blocks, seats all round ----
// The necks are on opposite sides, and S1 and S6 reach into the gaps beside them.
const OCTAGON = (w, h, c) => {
  const l = 455 - w, rr = 455 + w, t = 357 - h, b = 357 + h
  return [[l, t + c], [l, b - c], [l + c, b], [rr - c, b], [rr, b - c], [rr, t + c], [rr - c, t], [l + c, t], [l, t + c]]
}
const floor = (label, x, y, w, h) => ({ x, y, w, h, r: 8, label })
const ARENA_I = {
  v: 1, name: 'Arena: S stage, S1 to S6',
  blocks: [
    ...ringAlong(OCTAGON(192, 248, 80), 42, [5, 1, 3, 1, 5, 1, 3, 1], 1),
    ...ringAlong(OCTAGON(242, 298, 105), 42, [5, 1, 3, 1, 5, 1, 3, 1], 2),
  ],
  standing: [
    { points: [[280, 155], [398, 155], [398, 208], [468, 208], [468, 278], [280, 278]], label: 'S1' },
    floor('S2', 280, 295, 108, 104), floor('S3', 280, 411, 118, 130), floor('S4', 512, 155, 118, 128), floor('S5', 522, 295, 108, 104),
    { points: [[512, 436], [630, 436], [630, 541], [512, 541], [512, 507], [442, 507], [442, 443], [512, 443]], label: 'S6' },
  ],
  stage: [
    { type: 'poly', points: [[403, 125], [507, 125], [507, 439], [436, 439], [436, 513], [507, 513], [507, 590], [403, 590], [403, 284], [474, 284], [474, 202], [403, 202]] },
    stageText(455, 362),
  ],
}

export const VENUE_LAYOUTS = { 'ziggo-end': ZIGGO_END, 'ziggo-runway': ZIGGO_RUNWAY, 'arena-u': ARENA_U, 'arena-i': ARENA_I }
