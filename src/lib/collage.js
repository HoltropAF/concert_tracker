// * Share collage: a picture of a show (cover photo, ticket details and setlist) drawn with
// * the plain canvas API and handed to the share sheet. The layout maths is pure so it can
// * be tested; a setlist is always fitted: the text is scaled, put in more columns, split
// * over two pictures, and only as a last resort cut with "+N more".
import { newCanvas } from './shareImage.js'

export const FORMATS = {
  square: { id: 'square', label: 'Square', w: 1080, h: 1080 },
  story: { id: 'story', label: 'Story', w: 1080, h: 1920 },
}
const PAD = 70
const GAP = 40
const SIZES = [40, 36, 32, 28, 26, 24]
const MIN_SPLIT_SIZE = 28 // below this a second picture is better than tiny text

export const songNames = setlist => (Array.isArray(setlist) ? setlist : []).map(s => typeof s === 'string' ? s : s?.name).filter(s => typeof s === 'string' && s.trim()).map(s => s.trim())

// * Rough text width: about 0.55 em per character, long names are cut with "…" at 30 characters.
const shown = s => (s.length > 30 ? 30 : s.length)

// * The biggest text size and fewest columns that hold `songs` in an area `w` x `h`.
// * Returns { fits, fontSize, columns, rows, capacity }; when nothing fits at the smallest
// * size it returns that smallest size with `fits: false` and the room it has.
export function fitSetlist(songs, w, h) {
  const longest = Math.max(0, ...songs.map(shown))
  let last = null
  for (const fontSize of SIZES) {
    const rows = Math.floor(h / (fontSize * 1.5))
    for (const columns of [1, 2, 3]) {
      const colWidth = (w - GAP * (columns - 1)) / columns
      if (colWidth < longest * fontSize * 0.55) continue
      const capacity = columns * rows
      last = { fontSize, columns, rows, capacity }
      if (capacity >= songs.length) return { fits: true, ...last }
    }
  }
  const fallback = last || { fontSize: SIZES.at(-1), columns: 1, rows: Math.floor(h / (SIZES.at(-1) * 1.5)), capacity: Math.floor(h / (SIZES.at(-1) * 1.5)) }
  return { fits: false, ...fallback }
}

// * The room for the setlist on the first picture (after the photo and ticket details) and on a
// * continuation picture (almost the whole page).
export function setlistAreas(format, hasPhoto, hasRating = false) {
  const f = FORMATS[format] || FORMATS.square
  const photoH = hasPhoto ? (format === 'story' ? 640 : 300) : 0
  // What drawCollagePage uses above the list: padding, photo, label, artist, date, rating, divider.
  const header = 330 + photoH + (hasPhoto ? 10 : 0) + (hasRating ? 50 : 0)
  const footer = 90
  return { first: { w: f.w - PAD * 2, h: Math.max(0, f.h - footer - header) }, next: { w: f.w - PAD * 2, h: f.h - footer - 200 }, photoH }
}

// * Plans the pictures: [{ songs, fontSize, columns, start, more }]. One picture when it fits;
// * otherwise as much as reads well on the first and the rest on a second; if even that
// * overflows, the second ends with "+N more".
export function planCollage(setlist, { format = 'square', hasPhoto = false, hasRating = false } = {}) {
  const songs = songNames(setlist)
  const area = setlistAreas(format, hasPhoto, hasRating)
  const all = fitSetlist(songs, area.first.w, area.first.h)
  if (songs.length === 0 || all.fits) return { pages: [{ songs, ...all, start: 0, more: 0 }], areas: area, split: false }
  // Does it fit on the first picture at a size that is still comfortable? Then cut there.
  let firstFit = null
  for (let count = songs.length - 1; count >= 1; count--) {
    const f = fitSetlist(songs.slice(0, count), area.first.w, area.first.h)
    if (f.fits && f.fontSize >= MIN_SPLIT_SIZE) { firstFit = { count, f }; break }
  }
  if (!firstFit) return { pages: [{ songs: songs.slice(0, all.capacity), ...all, start: 0, more: Math.max(0, songs.length - all.capacity) }], areas: area, split: false }
  const rest = songs.slice(firstFit.count)
  const second = fitSetlist(rest, area.next.w, area.next.h)
  const page1 = { songs: songs.slice(0, firstFit.count), ...firstFit.f, start: 0, more: 0 }
  if (second.fits) return { pages: [page1, { songs: rest, ...second, start: firstFit.count, more: 0 }], areas: area, split: true }
  const keep = Math.max(0, second.capacity - 1)
  return { pages: [page1, { songs: rest.slice(0, keep), ...second, start: firstFit.count, more: rest.length - keep }], areas: area, split: true }
}

const niceDate = iso => /^\d{4}-\d{2}-\d{2}/.test(iso || '') ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

const ellipsize = (ctx, text, maxWidth) => {
  let t = String(text || '')
  if (ctx.measureText(t).width <= maxWidth) return t
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

const SERIF = "'Syne', 'DM Sans', system-ui, sans-serif"
const SANS = "'DM Sans', system-ui, sans-serif"
const MONO = "'DM Mono', ui-monospace, monospace"

// * Draws one picture of the plan. Page 0 carries the photo and ticket details; a second page
// * is a plain "continued" list. Flat colours only.
export function drawCollagePage(concert, plan, pageIndex, { photo = null, accent = '#a78bfa', ratingMax = 5, format = 'square' } = {}) {
  const f = FORMATS[format] || FORMATS.square
  const { w, h } = f
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1d1b26'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = accent; ctx.fillRect(0, 0, w, 18)
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'
  const page = plan.pages[pageIndex]
  let y = PAD
  if (pageIndex === 0) {
    if (photo) {
      const boxW = w - PAD * 2, boxH = plan.areas.photoH
      ctx.save(); ctx.beginPath(); ctx.roundRect(PAD, y, boxW, boxH, 36); ctx.clip()
      const scale = Math.max(boxW / photo.width, boxH / photo.height)
      ctx.drawImage(photo, PAD + (boxW - photo.width * scale) / 2, y + (boxH - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
      ctx.restore(); y += boxH + 50
    } else y += 40
    ctx.fillStyle = accent; ctx.font = `600 30px ${MONO}`
    ctx.fillText(concert.type === 'festival' ? 'FESTIVAL PASS' : 'ADMIT ONE', PAD, y); y += 74
    ctx.fillStyle = '#f4f1ff'
    let size = 70
    do { ctx.font = `800 ${size}px ${SERIF}`; size -= 4 } while (size > 40 && ctx.measureText(concert.artist || '').width > w - PAD * 2)
    ctx.fillText(ellipsize(ctx, concert.artist, w - PAD * 2), PAD, y); y += 56
    ctx.fillStyle = '#b9b6cf'; ctx.font = `400 34px ${SANS}`
    ctx.fillText(ellipsize(ctx, [niceDate(concert.date), concert.venue, concert.city].filter(Boolean).join('  ·  '), w - PAD * 2), PAD, y); y += 40
    if (Number(concert.rating) > 0) { ctx.fillStyle = accent; ctx.font = `400 40px ${SANS}`; ctx.fillText('★'.repeat(Math.min(10, Number(concert.rating))) + `  ${concert.rating}/${ratingMax}`, PAD, y + 20); y += 50 }
    y += 30
  } else {
    ctx.fillStyle = '#f4f1ff'; ctx.font = `800 54px ${SERIF}`
    ctx.fillText(ellipsize(ctx, `${concert.artist}, continued`, w - PAD * 2), PAD, y + 50); y += 110
  }
  ctx.strokeStyle = '#3a3652'; ctx.setLineDash([10, 12]); ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(w - PAD, y); ctx.stroke(); ctx.setLineDash([]); y += 20
  if (page && page.songs.length) {
    const colW = (w - PAD * 2 - GAP * (page.columns - 1)) / page.columns
    const lineH = page.fontSize * 1.5
    const items = [...page.songs.map((s, i) => `${page.start + i + 1}. ${s}`), ...(page.more ? [`+${page.more} more`] : [])]
    ctx.fillStyle = '#d9d6ee'; ctx.font = `500 ${page.fontSize}px ${SANS}`
    items.forEach((line, i) => {
      const col = Math.floor(i / page.rows), row = i % page.rows
      ctx.fillStyle = page.more && i === items.length - 1 ? '#9d9ab8' : '#d9d6ee'
      ctx.fillText(ellipsize(ctx, line, colW - 8), PAD + col * (colW + GAP), y + page.fontSize + row * lineH)
    })
  }
  ctx.fillStyle = '#7f7c99'; ctx.font = `400 28px ${MONO}`
  const tag = plan.pages.length > 1 ? `settracker · ${pageIndex + 1} of ${plan.pages.length}` : 'settracker'
  ctx.fillText(tag, PAD, h - 50)
  return canvas
}
