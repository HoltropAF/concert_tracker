// * Your own seat map on a show: a picture without a background that you made with your own AI
// * app, plus your pin on it. One picture is stored as both `dark` and `light`; older maps have two. No network or app imports here, so backups and tests can use it.

export const SEAT_PROMPT = `Redraw the attached seat map as a clean top-down chart.

Layout: keep the stage, walkways and every section
in the same position. Don't invent sections; ask
me if one is unclear. Leave out legends,
footnotes, logos and icons.

Canvas: 1820 x 1430 pixels, fully transparent: no
background colour. Fit the whole map, centred,
with nothing cropped.

Style: flat shapes, bold sans-serif labels, thin
gaps between sections. Seat zones from closest to
furthest: #977bea, #c68bbc, #464294, #77abc5.
Stage: #8f86c9. It must read on black and on
white, so use no near-black or near-white shapes.

Text: no section numbers, row numbers or block
names. The only words allowed are STAGE on the
stage and STANDING on standing areas, both in
#14101f.

Draw it with code. Check the result against my map
and fix overlaps.
Give me one PNG with a transparent background,
named seatmap.png (a zip with it is fine too).`

// * The picture is named after the show, so saved maps can be told apart: artist, date, "seat map".
export function seatMapName(concert) {
  const artist = String(concert?.artist || '').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(concert?.date || '') && concert.date !== '9999-12-31' ? concert.date : ''
  return `${[artist, date, 'seat map'].filter(Boolean).join(' ')}.png`
}
export const seatPrompt = concert => SEAT_PROMPT.replace('seatmap.png', () => seatMapName(concert))

const isPath = v => typeof v === 'string' && !!v

export function seatMapOf(concert) {
  const m = concert?.seatMap
  if (!m || typeof m !== 'object' || !isPath(m.dark) || !isPath(m.light)) return null
  const pin = Number.isFinite(m.pin?.x) && Number.isFinite(m.pin?.y) ? { x: m.pin.x, y: m.pin.y } : null
  const text = v => typeof v === 'string' ? v.slice(0, 30) : ''
  return { dark: m.dark, light: m.light, pin, block: text(m.block), row: text(m.row) }
}

// * Every stored file a set of shows still needs (storage clean-up, backups, offline copies).
export const seatMapPaths = concerts => (concerts || []).flatMap(c => {
  const m = seatMapOf(c)
  return m ? [...new Set([m.dark, m.light])] : []
})

// * General admission and friends: there is no seat, so the app asks where you stood.
export const isStanding = ticketType => /(^|[^a-z])(ga|gc|standing|floor|pit|general|golden circle)([^a-z]|$)/i.test(String(ticketType || ''))

// ---- the zip ----
export const MAX_ZIP = 10 * 1024 * 1024
export const MAX_IMAGE = 10 * 1024 * 1024
const WRONG = 'The zip needs one PNG, or dark.png and light.png, and nothing else.'
const DAMAGED = 'That zip can’t be read. Download it again, or add the image itself instead.'

async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This device can’t open zips. Add the image itself instead.')
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_IMAGE) { reader.cancel(); throw new Error('An image in the zip is too big (10 MB at most).') }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  chunks.reduce((at, chunk) => { out.set(chunk, at); return at + chunk.length }, 0)
  return out
}

const isPng = bytes => [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)

// * Takes an ArrayBuffer and returns { seatmap } or { dark, light } as PNG bytes. Folders and the hidden
// * files a Mac adds are skipped; anything else makes the zip wrong.
export async function readSeatZip(buffer) {
  if (buffer.byteLength > MAX_ZIP) throw new Error('That zip is too big (10 MB at most).')
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  let end = bytes.length - 22
  while (end >= 0 && end >= bytes.length - 65557 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new Error(DAMAGED)
  const found = {}
  let at = view.getUint32(end + 16, true)
  const count = view.getUint16(end + 10, true)
  const files = []
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw new Error(DAMAGED)
    const nameLength = view.getUint16(at + 28, true)
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength))
    const entry = { name, flags: view.getUint16(at + 8, true), method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), local: view.getUint32(at + 42, true) }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
    const base = name.split('/').pop()
    if (name.endsWith('/') || name.startsWith('__MACOSX/') || base.startsWith('.')) continue
    files.push({ ...entry, base: base.toLowerCase() })
  }
  // One picture can have any name; it comes back as `seatmap`.
  const single = files.length === 1 && files[0].base.endsWith('.png') && !['dark.png', 'light.png'].includes(files[0].base)
  if (!single && files.map(f => f.base).sort().join() !== 'dark.png,light.png') throw new Error(WRONG)
  for (const file of files) {
    if (file.flags & 1) throw new Error('That zip has a password. Make one without it.')
    if (file.local + 30 > bytes.length || view.getUint32(file.local, true) !== 0x04034b50) throw new Error(DAMAGED)
    const start = file.local + 30 + view.getUint16(file.local + 26, true) + view.getUint16(file.local + 28, true)
    if (start + file.packed > bytes.length || (file.method !== 0 && file.method !== 8)) throw new Error(DAMAGED)
    const raw = bytes.subarray(start, start + file.packed)
    const data = file.method === 8 ? await inflate(raw).catch(e => { throw /too big|can’t open/.test(e.message) ? e : new Error(DAMAGED) }) : raw.slice()
    if (data.length > MAX_IMAGE) throw new Error('An image in the zip is too big (10 MB at most).')
    if (!isPng(data)) throw new Error(`${file.base} is not a PNG image.`)
    found[single ? 'seatmap' : file.base.replace('.png', '')] = data
  }
  return found
}
