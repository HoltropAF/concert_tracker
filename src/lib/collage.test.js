import test from 'node:test'
import assert from 'node:assert/strict'
import { songNames, fitSetlist, setlistAreas, planCollage, FORMATS } from './collage.js'

const songs = n => Array.from({ length: n }, (_, i) => `Song number ${i + 1}`)

test('song names are cleaned: objects, blanks and odd data', () => {
  assert.deepEqual(songNames([{ name: 'A' }, ' B ', '', null, { x: 1 }, 5]), ['A', 'B'])
  assert.deepEqual(songNames(undefined), [])
})

test('a short setlist fits at the biggest size in one column', () => {
  const f = fitSetlist(songs(6), 940, 500)
  assert.equal(f.fits, true)
  assert.equal(f.fontSize, 40)
  assert.equal(f.columns, 1)
})

test('more songs shrink the text and add columns before anything is cut', () => {
  const f = fitSetlist(songs(24), 940, 500)
  assert.equal(f.fits, true)
  assert.ok(f.columns >= 2 || f.fontSize < 40)
  assert.ok(f.columns * f.rows >= 24)
})

test('very long song names cannot use three narrow columns', () => {
  const long = Array.from({ length: 12 }, (_, i) => `A very long song name that goes on and on ${i}`)
  const f = fitSetlist(long, 940, 400)
  assert.ok(f.columns <= 2)
})

test('every plan, for any setlist length, fits its pictures or says what is cut', () => {
  for (const format of ['square', 'story']) {
    for (const hasPhoto of [false, true]) {
      for (const n of [0, 1, 5, 12, 20, 30, 45, 60, 100, 300]) {
        const plan = planCollage(songs(n), { format, hasPhoto, hasRating: true })
        assert.ok(plan.pages.length >= 1 && plan.pages.length <= 2, `${format} ${hasPhoto} ${n}`)
        const shownCount = plan.pages.reduce((c, p) => c + p.songs.length, 0)
        const more = plan.pages.reduce((c, p) => c + p.more, 0)
        assert.equal(shownCount + more, n, `${format} ${hasPhoto} ${n} all songs accounted for`)
        plan.pages.forEach((p, i) => {
          const area = i === 0 ? plan.areas.first : plan.areas.next
          const lines = p.songs.length + (p.more ? 1 : 0)
          assert.ok(lines <= p.columns * p.rows || lines === 0, `${format} ${hasPhoto} ${n} page ${i} lines`)
          assert.ok(p.rows * p.fontSize * 1.5 <= area.h + 1, `${format} ${hasPhoto} ${n} page ${i} height`)
          if (i > 0) assert.equal(p.start, plan.pages[0].songs.length)
        })
      }
    }
  }
})

test('a long setlist is split in two pictures before it is cut, and small text is avoided', () => {
  const plan = planCollage(songs(40), { format: 'square', hasPhoto: true })
  assert.equal(plan.split, true)
  assert.equal(plan.pages.length, 2)
  assert.ok(plan.pages[0].fontSize >= 28)
  assert.equal(plan.pages[1].more, 0)
})

test('only an enormous setlist ends with "+N more"', () => {
  const plan = planCollage(songs(300), { format: 'square', hasPhoto: true })
  assert.ok(plan.pages.at(-1).more > 0)
  assert.equal(planCollage(songs(20), { format: 'story' }).pages.length, 1)
})

test('the story format holds more than the square', () => {
  const a = setlistAreas('square', true)
  const b = setlistAreas('story', true)
  assert.ok(b.first.h > a.first.h)
  assert.equal(FORMATS.story.h, 1920)
  assert.equal(planCollage([], { format: 'square' }).pages[0].songs.length, 0)
})
