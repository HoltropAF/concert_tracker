// * Share collage: a picture of a show (cover photo, ticket details and setlist) drawn
// * with the plain canvas API and handed to the share sheet. The layout maths is pure so
// * it can be tested; the drawing is done in the browser.
import { newCanvas, paintBackdrop } from './shareImage.js'

const songName = s => typeof s === 'string' ? s : s?.name || ''

// * Splits a setlist into at most `columns` x `rows` cells; leftover songs become "+N more".
export function setlistCells(setlist, columns = 2, rows = 9) {
  const songs = (Array.isArray(setlist) ? setlist : []).map(songName).filter(Boolean)
  const capacity = columns * rows
  const shown = songs.length > capacity ? songs.slice(0, capacity - 1) : songs
  const more = songs.length - shown.length
  const items = shown.map((name, i) => `${i + 1}. ${name}`)
  if (more > 0) items.push(`+${more} more`)
  const perColumn = Math.ceil(items.length / columns) || 1
  return Array.from({ length: columns }, (_, c) => items.slice(c * perColumn, (c + 1) * perColumn)).filter(col => col.length)
}

const niceDate = iso => /^\d{4}-\d{2}-\d{2}/.test(iso || '') ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''

const ellipsize = (ctx, text, maxWidth) => {
  let t = String(text || '')
  if (ctx.measureText(t).width <= maxWidth) return t
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

export function drawCollage(concert, { photo = null, accent = '#a78bfa', ratingMax = 5 } = {}) {
  const w = 1080, h = 1350, pad = 70
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  paintBackdrop(ctx, w, h, accent)
  let y = pad
  if (photo) {
    const boxW = w - pad * 2, boxH = 520
    ctx.save(); ctx.beginPath(); ctx.roundRect(pad, y, boxW, boxH, 36); ctx.clip()
    const scale = Math.max(boxW / photo.width, boxH / photo.height)
    ctx.drawImage(photo, pad + (boxW - photo.width * scale) / 2, y + (boxH - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
    ctx.restore(); y += boxH + 50
  } else y += 40
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = accent; ctx.font = "600 30px 'DM Mono', ui-monospace, monospace"
  ctx.fillText(concert.type === 'festival' ? 'FESTIVAL PASS' : 'ADMIT ONE', pad, y); y += 74
  ctx.fillStyle = '#e2e0ff'
  let size = 70 // shrink a long name before cutting it
  do { ctx.font = `800 ${size}px 'Syne', 'DM Sans', system-ui, sans-serif`; size -= 4 } while (size > 40 && ctx.measureText(concert.artist || '').width > w - pad * 2)
  ctx.fillText(ellipsize(ctx, concert.artist, w - pad * 2), pad, y); y += 56
  ctx.fillStyle = '#9491b8'; ctx.font = "400 34px 'DM Sans', system-ui, sans-serif"
  ctx.fillText(ellipsize(ctx, [niceDate(concert.date), concert.venue, concert.city].filter(Boolean).join('  ·  '), w - pad * 2), pad, y); y += 40
  if (Number(concert.rating) > 0) { ctx.fillStyle = accent; ctx.font = "400 40px 'DM Sans', sans-serif"; ctx.fillText('★'.repeat(Math.min(10, Number(concert.rating))) + `  ${concert.rating}/${ratingMax}`, pad, y + 20); y += 50 }
  y += 30
  ctx.strokeStyle = '#3a3466'; ctx.setLineDash([10, 12]); ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke(); ctx.setLineDash([]); y += 56
  const rows = photo ? 9 : 14
  const cols = setlistCells(concert.setlist, 2, rows)
  ctx.fillStyle = '#c4c2f0'; ctx.font = "500 32px 'DM Sans', system-ui, sans-serif"
  const colW = (w - pad * 2) / 2
  cols.forEach((col, c) => col.forEach((line, r) => ctx.fillText(ellipsize(ctx, line, colW - 24), pad + c * colW, y + r * 50)))
  ctx.fillStyle = '#6b6a8f'; ctx.font = "400 28px 'DM Mono', ui-monospace, monospace"
  ctx.fillText('settracker', pad, h - 50)
  return canvas
}
