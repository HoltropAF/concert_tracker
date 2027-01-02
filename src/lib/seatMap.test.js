import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { isStanding, readSeatZip, seatMapName, seatMapOf, seatMapPaths, seatPrompt } from './seatMap.js'

const png = tail => Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...Buffer.from(tail)])

// A small zip writer for the test (the reader does not check checksums).
function zip(files, method = 8) {
  const parts = [], central = []
  let offset = 0
  for (const [name, data] of files) {
    const body = method === 8 ? deflateRawSync(data) : Buffer.from(data)
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(method, 8); head.writeUInt32LE(body.length, 18); head.writeUInt16LE(name.length, 26)
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(method, 10); entry.writeUInt32LE(body.length, 20); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(offset, 42)
    parts.push(head, Buffer.from(name), body); central.push(entry, Buffer.from(name))
    offset += 30 + name.length + body.length
  }
  const size = central.reduce((n, b) => n + b.length, 0)
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(offset, 16)
  const all = Buffer.concat([...parts, ...central, end])
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length)
}

test('a zip with dark.png and light.png is read, packed or stored, also inside a folder', async () => {
  for (const method of [0, 8]) {
    const out = await readSeatZip(zip([['map/Dark.png', png('d')], ['map/light.png', png('l')], ['__MACOSX/map/._Dark.png', png('x')]], method))
    assert.deepEqual([...out.dark], [...png('d')])
    assert.deepEqual([...out.light], [...png('l')])
  }
})

test('any other zip is refused', async () => {
  await assert.rejects(readSeatZip(zip([['dark.png', png('d')]])), /nothing else/)
  await assert.rejects(readSeatZip(zip([['dark.png', png('d')], ['light.png', png('l')], ['notes.txt', png('n')]])), /nothing else/)
  await assert.rejects(readSeatZip(zip([['dark.png', Uint8Array.from([1, 2, 3])], ['light.png', png('l')]])), /not a PNG/)
  await assert.rejects(readSeatZip(new ArrayBuffer(40)), /can’t be read/)
})

test('seat maps need both pictures, and their files are counted as in use', () => {
  assert.equal(seatMapOf({ seatMap: { dark: 'u/a.png' } }), null)
  assert.deepEqual(seatMapPaths([{ seatMap: { dark: 'u/a.png', light: 'u/b.png' } }, {}]), ['u/a.png', 'u/b.png'])
  assert.equal(seatMapOf({ seatMap: { dark: 'a', light: 'b', pin: { x: 'no' } } }).pin, null)
})

test('standing tickets are told apart from seats', () => {
  for (const type of ['GA', 'GC', 'Standing', 'Floor', 'Golden Circle', 'VIP GA']) assert.ok(isStanding(type), type)
  for (const type of ['Seated', 'Cat 1', 'Gallery', '', null]) assert.ok(!isStanding(type), String(type))
})

test('one picture is enough, and it is stored and counted once', async () => {
  const out = await readSeatZip(zip([['seatmap.png', png('s')]]))
  assert.deepEqual([...out.seatmap], [...png('s')])
  const one = { seatMap: { dark: 'u/a.png', light: 'u/a.png' } }
  assert.equal(seatMapOf(one).light, 'u/a.png')
  assert.deepEqual(seatMapPaths([one]), ['u/a.png'])
})

test('the picture is named after the artist and date, also inside a zip', async () => {
  const show = { artist: 'AC/DC', date: '2027-07-27' }
  assert.equal(seatMapName(show), 'AC DC 2027-07-27 seat map.png')
  assert.equal(seatMapName({ artist: 'Stray Kids', date: '9999-12-31' }), 'Stray Kids seat map.png')
  assert.ok(seatPrompt(show).includes('AC DC 2027-07-27 seat map.png'))
  const out = await readSeatZip(zip([[seatMapName(show), png('s')]]))
  assert.deepEqual([...out.seatmap], [...png('s')])
})
