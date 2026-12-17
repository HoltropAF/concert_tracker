import { fitLines } from './textWrap.js'
import { SHEET } from './setlistSheet.js'
import { PIN, VIEW, drawList } from './stageLayout.js'
// * Draws shareable images with the plain canvas API (no extra library) and hands them to
// * the phone's share sheet, or downloads them. Nothing is uploaded anywhere.

const fit = (ctx, text, maxWidth) => {
  let t = String(text || '')
  if (ctx.measureText(t).width <= maxWidth) return t
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

export function newCanvas(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  return canvas
}


export const TIER_COLOURS = { bronze: '#c98a4b', silver: '#b8bec9', gold: '#f2c14e', platinum: '#8fd3c8', diamond: '#8ab4f8' }

// * A plain, warm card for one earned badge, to share or keep. Drawn on this device.
export function drawBadgeImage(badge, accent = '#a78bfa') {
  const w = 1080, h = 1080
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1d1b26'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = accent; ctx.fillRect(0, 0, w, 24)
  const ring = TIER_COLOURS[badge.tier] || accent
  ctx.beginPath(); ctx.arc(w / 2, 400, 230, 0, 6.2832)
  ctx.fillStyle = '#2a2736'; ctx.fill(); ctx.lineWidth = 22; ctx.strokeStyle = ring; ctx.stroke()
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.font = "200px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif"
  ctx.fillStyle = '#fff'; ctx.fillText(badge.icon, w / 2, 410)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#f4f1ff'; ctx.font = "800 84px 'Syne', 'DM Sans', system-ui, sans-serif"
  ctx.fillText(fit(ctx, badge.name, w - 140), w / 2, 780)
  ctx.fillStyle = ring; ctx.font = "600 44px 'DM Mono', ui-monospace, monospace"
  const label = badge.tier && badge.tier !== 'earned' ? `${badge.tier[0].toUpperCase()}${badge.tier.slice(1)} · ${badge.rarityLabel}` : `Earned · ${badge.rarityLabel}`
  ctx.fillText(label, w / 2, 850)
  ctx.fillStyle = '#b9b6cf'; ctx.font = "400 38px 'DM Sans', system-ui, sans-serif"
  ctx.fillText(fit(ctx, `For ${badge.hint.replace(/\s*\([^)]*\)\s*$/, '')}`, w - 140), w / 2, 915)
  ctx.fillStyle = '#7f7c99'; ctx.font = "400 30px 'DM Mono', ui-monospace, monospace"
  ctx.fillText('settracker', w / 2, 1015)
  return canvas
}

// * Flat, self-made drawings for the story slides (no images, no emoji): `kind` is one of
// * ticket, mic, pin, note, heart, people, star, calendar. Drawn in `colour` at (cx, cy).
export function drawFlatArt(ctx, kind, cx, cy, s, colour, bg = '#000') {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = colour; ctx.strokeStyle = colour; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }
  if (kind === 'ticket') { rr(-s / 2, -s * 0.3, s, s * 0.6, s * 0.08); ctx.fill(); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(-s / 2, 0, s * 0.09, 0, 6.3); ctx.arc(s / 2, 0, s * 0.09, 0, 6.3); ctx.fill(); ctx.strokeStyle = bg; ctx.setLineDash([s * 0.05, s * 0.05]); ctx.beginPath(); ctx.moveTo(s * 0.18, -s * 0.24); ctx.lineTo(s * 0.18, s * 0.24); ctx.stroke() }
  else if (kind === 'mic') { rr(-s * 0.14, -s * 0.45, s * 0.28, s * 0.5, s * 0.14); ctx.fill(); ctx.beginPath(); ctx.arc(0, -s * 0.02, s * 0.27, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, s * 0.25); ctx.lineTo(0, s * 0.45); ctx.moveTo(-s * 0.16, s * 0.45); ctx.lineTo(s * 0.16, s * 0.45); ctx.stroke() }
  else if (kind === 'pin') { ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.3, Math.PI * 0.82, Math.PI * 2.18); ctx.lineTo(0, s * 0.46); ctx.closePath(); ctx.fill(); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.11, 0, 6.3); ctx.fill() }
  else if (kind === 'note') { ctx.beginPath(); ctx.ellipse(-s * 0.2, s * 0.28, s * 0.17, s * 0.12, -0.3, 0, 6.3); ctx.fill(); ctx.fillRect(-s * 0.06, -s * 0.4, s * 0.07, s * 0.7); ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * 0.4); ctx.lineTo(s * 0.3, -s * 0.28); ctx.lineTo(s * 0.3, -s * 0.12); ctx.lineTo(-s * 0.06, -s * 0.24); ctx.fill() }
  else if (kind === 'heart') { ctx.beginPath(); ctx.moveTo(0, s * 0.38); ctx.bezierCurveTo(-s * 0.6, -s * 0.02, -s * 0.3, -s * 0.5, 0, -s * 0.2); ctx.bezierCurveTo(s * 0.3, -s * 0.5, s * 0.6, -s * 0.02, 0, s * 0.38); ctx.fill() }
  else if (kind === 'people') { for (const [x, r] of [[-s * 0.2, 0.17], [s * 0.2, 0.17]]) { ctx.beginPath(); ctx.arc(x, -s * 0.18, s * r, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(x, s * 0.4, s * 0.27, Math.PI, 0); ctx.fill() } }
  else if (kind === 'star') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.2 : s * 0.46; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.fill() }
  else { rr(-s * 0.42, -s * 0.34, s * 0.84, s * 0.76, s * 0.08); ctx.fill(); ctx.fillStyle = bg; ctx.fillRect(-s * 0.36, -s * 0.16, s * 0.72, s * 0.52); ctx.fillStyle = colour; ctx.fillRect(-s * 0.26, -s * 0.44, s * 0.07, s * 0.2); ctx.fillRect(s * 0.19, -s * 0.44, s * 0.07, s * 0.2) }
  ctx.restore()
}

// * One story slide as a 1080x1920 picture: flat colour, big type, a flat drawing.
// * A picture cropped to fill a rounded square.
function drawCover(ctx, bmp, x, y, s, r, h = s) {
  ctx.save()
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, s, h, r) : ctx.rect(x, y, s, h); ctx.clip()
  const scale = Math.max(s / bmp.width, h / bmp.height)
  ctx.drawImage(bmp, x + (s - bmp.width * scale) / 2, y + (h - bmp.height * scale) / 2, bmp.width * scale, bmp.height * scale)
  ctx.restore()
}

// * `photos` are already loaded pictures (ImageBitmap) from the show covers on this device; without
// * them the slide is drawn as before.
export function drawSlideImage(content, colour, label, photos = []) {
  const w = 1080, h = 1920, pad = 90
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = colour.bg; ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = colour.fg
  const grid = !!content.grid
  const cover = !!content.cover && photos.length > 0
  let kickerY = 560, y = 780
  if (cover) {
    const p = photos[0], scale = Math.max(w / p.width, h / p.height)
    ctx.drawImage(p, (w - p.width * scale) / 2, (h - p.height * scale) / 2, p.width * scale, p.height * scale)
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0.72)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ffffff'
  } else if (grid) {
    // One big cover and three small ones; a missing cover is a plain tile.
    const gap = 20, bigH = Math.round((w - pad * 2) * 3 / 4), small = Math.floor((w - pad * 2 - gap * 2) / 3)
    const tile = (x, yy, ww, hh, r) => { ctx.save(); ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, yy, ww, hh, r) : ctx.rect(x, yy, ww, hh); ctx.fill(); ctx.restore() }
    if (photos[0]) drawCover(ctx, photos[0], pad, 150, w - pad * 2, 36, bigH); else tile(pad, 150, w - pad * 2, bigH, 36)
    for (let i = 0; i < 3; i++) { const x = pad + i * (small + gap), yy = 150 + bigH + gap; if (photos[i + 1]) drawCover(ctx, photos[i + 1], x, yy, small, 28); else tile(x, yy, small, small, 28) }
    kickerY = 150 + bigH + gap + small + 110; y = kickerY + 90
  } else drawFlatArt(ctx, content.art, w - pad - 150, 250, 300, colour.fg, colour.bg)
  ctx.font = "600 46px 'DM Mono', ui-monospace, monospace"
  ctx.fillText(String(content.kicker).toUpperCase(), pad, kickerY)
  if (content.big !== undefined) {
    const bigText = content.bigIsNumber ? (Number.isInteger(content.big) ? content.big.toLocaleString('en-GB') : String(content.big)) : String(content.big)
    let size = content.bigIsNumber ? 360 : 150
    do { ctx.font = `800 ${size}px 'Syne', 'DM Sans', system-ui, sans-serif`; size -= 8 } while (size > 60 && ctx.measureText(bigText).width > w - pad * 2)
    ctx.fillText(bigText, pad, y)
    y += 120
    if (content.suffix) { ctx.font = "700 84px 'Syne', 'DM Sans', system-ui, sans-serif"; ctx.fillText(fit(ctx, content.suffix, w - pad * 2), pad, y); y += 110 }
  }
  ctx.font = "600 62px 'DM Sans', system-ui, sans-serif"
  for (const line of content.lines) { ctx.fillText(fit(ctx, line, w - pad * 2), pad, y); y += 96 }
  ctx.font = "500 38px 'DM Mono', ui-monospace, monospace"; ctx.fillStyle = (cover ? '#ffffff' : colour.fg) + 'cc'
  ctx.fillText(`settracker · ${label}`, pad, h - 110)
  return canvas
}

// * Hands pictures to the phone's share sheet, or downloads them. Returns 'shared', 'downloaded',
// * 'cancelled' or 'failed'.
async function shareBlobs(canvases, names, title) {
  const blobs = await Promise.all(canvases.map(c => new Promise(resolve => c.toBlob(resolve, 'image/png'))))
  if (blobs.some(b => !b)) return 'failed'
  const files = blobs.map((b, i) => new File([b], names[i], { type: 'image/png' }))
  try {
    if (navigator.canShare?.({ files })) { await navigator.share({ files, title }); return 'shared' }
  } catch (err) { if (err?.name === 'AbortError') return 'cancelled' }
  files.forEach((file, i) => {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a'); a.href = url; a.download = file.name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000 + i * 500)
  })
  return 'downloaded'
}

export const shareCanvas = (canvas, filename, title = 'My year in shows') => shareBlobs([canvas], [filename], title)
export const shareCanvases = (canvases, baseName, title) => shareBlobs(canvases, canvases.map((_, i) => canvases.length > 1 ? `${baseName}-${i + 1}.png` : `${baseName}.png`), title)

// * "My Lowlands 2023": a flat card with the wristband and the top five acts. Drawn here, no pictures from outside.
export function drawFestivalCard(content, colour = '#dd9079') {
  const w = 1080, h = 1350, pad = 80, ink = '#15101a'
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = colour; ctx.fillRect(0, 0, w, h)
  const font = size => `800 ${size}px 'Syne', 'DM Sans', system-ui, sans-serif`
  const measure = (s, size) => { ctx.font = font(size); return ctx.measureText(s).width }
  // The band: the whole name, on as many lines as it needs, with the year on its own line under it.
  const name = fitLines(content.name, w - pad * 2 - 120, [84, 72, 62, 52], 2, measure)
  const step = name.size * 1.15, band = Math.max(190, name.lines.length * step + 130)
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(pad, pad, w - pad * 2, band)
  ctx.fillStyle = 'rgba(0,0,0,0.12)'
  for (let x = pad + 14; x < w - pad - 14; x += 24) ctx.fillRect(x, pad, 8, band)
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(pad, pad, 22, band); ctx.fillRect(w - pad - 22, pad, 22, band)
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink
  ctx.font = font(name.size)
  const top = pad + (band - name.lines.length * step - 60) / 2
  name.lines.forEach((line, i) => ctx.fillText(line, pad + 60, top + step * (i + 0.5)))
  ctx.font = "600 48px 'DM Mono', ui-monospace, monospace"
  ctx.fillText(String(content.year), pad + 60, top + name.lines.length * step + 36)
  ctx.textBaseline = 'alphabetic'
  const title = fitLines(content.title, w - pad * 2, [100, 86, 74, 62], 2, measure)
  ctx.font = font(title.size)
  let y = pad + band + 150
  for (const line of title.lines) { ctx.fillText(line, pad, y); y += title.size * 1.15 }
  const listTop = y + 40
  ctx.font = "700 54px 'DM Sans', system-ui, sans-serif"
  content.top.forEach((act, i) => ctx.fillText(fit(ctx, `${i + 1}. ${act}`, w - pad * 2), pad, listTop + i * 90))
  ctx.font = "500 38px 'DM Mono', ui-monospace, monospace"; ctx.globalAlpha = 0.8
  ctx.fillText(fit(ctx, content.footer, w - pad * 2), pad, h - 90)
  ctx.globalAlpha = 1
  return canvas
}

// * The setlist sheet: a white page taped up, the whole night in capitals. `plan` comes from
// * planSheet (lib/setlistSheet); one canvas per page.
const sheetFont = (size, weight = 800) => `${weight} ${size}px 'Syne', 'DM Sans', system-ui, sans-serif`
export function sheetMeasure() {
  const ctx = newCanvas(1, 1).getContext('2d')
  return (s, size) => { ctx.font = sheetFont(size); return ctx.measureText(s).width }
}
export function drawSetlistSheet(plan, index, meta) {
  const { width: w, height: h, pad, top } = SHEET
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = '#efeadc'; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(160,150,115,0.45)'; ctx.fillRect(w * 0.35, 0, w * 0.3, 64)
  ctx.fillStyle = '#17150f'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
  const title = fitLines(meta.artist.toUpperCase(), w - pad * 2, [110, 92, 76, 62], 2, (s, size) => { ctx.font = sheetFont(size); return ctx.measureText(s).width })
  ctx.font = sheetFont(title.size)
  let y = 150
  for (const line of title.lines.slice(0, 2)) { ctx.fillText(fit(ctx, line, w - pad * 2), w / 2, y); y += title.size * 1.05 }
  ctx.font = "500 30px 'DM Mono', ui-monospace, monospace"
  for (const line of [meta.tour, meta.where, meta.stars].filter(Boolean)) { ctx.fillText(fit(ctx, line.toUpperCase(), w - pad * 2), w / 2, y); y += 44 }
  const { size, lineHeight, width } = plan
  ctx.textAlign = 'left'
  const noteSize = Math.round(size * 0.62)
  plan.pages[index].forEach((column, c) => {
    const x = pad + c * (width + 40)
    for (const item of column) {
      let line = top + item.y + size
      if (item.type === 'song') {
        ctx.fillStyle = '#8a8578'; ctx.font = `500 ${noteSize}px 'DM Mono', ui-monospace, monospace`
        ctx.fillText(String(item.n), x, line)
        ctx.fillStyle = '#17150f'; ctx.font = sheetFont(size)
        for (const text of item.lines) { ctx.fillText(text, x + size * 2, line); line += lineHeight }
        ctx.fillStyle = '#6b665a'; ctx.font = `400 ${noteSize}px 'DM Sans', system-ui, sans-serif`
        for (const text of item.noteLines) { ctx.fillText(fit(ctx, text, width - size * 2), x + size * 2, line - lineHeight + Math.round(size * 0.85)); line += Math.round(size * 0.8) }
      } else {
        line += Math.round(size * 0.5)
        ctx.fillStyle = '#17150f'; ctx.fillRect(x, line - size - 8, width, item.type === 'act' ? 6 : 3)
        ctx.font = sheetFont(item.type === 'act' ? size : Math.round(size * 0.82))
        ctx.fillStyle = item.type === 'act' ? '#a03060' : '#17150f'
        for (const text of item.lines) { ctx.fillText(text, x, line + 4); line += lineHeight }
      }
    }
  })
  ctx.fillStyle = '#8a8578'; ctx.textAlign = 'center'; ctx.font = "400 28px 'DM Mono', ui-monospace, monospace"
  ctx.fillText(plan.pages.length > 1 ? `settracker · ${index + 1} of ${plan.pages.length}` : 'settracker', w / 2, h - 60)
  return canvas
}

// * "Where I was": the venue drawing with the pin, as its own picture next to the setlist sheet.
export function drawSpotImage(layout, palette, spot, meta) {
  const w = 1080, h = 1350
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = palette.background; ctx.fillRect(0, 0, w, h)
  const scale = (w - 80) / VIEW.w
  ctx.save(); ctx.translate(40, 300); ctx.scale(scale, scale)
  for (const s of drawList(layout, palette)) {
    ctx.save()
    if (s.clip) ctx.clip(new Path2D(s.clip.d), 'evenodd')
    if (s.text !== undefined) { ctx.fillStyle = s.fill; ctx.textAlign = 'center'; ctx.font = `800 ${s.size || 16}px system-ui, sans-serif`; ctx.fillText(s.text, s.x, s.y) }
    else {
      const path = new Path2D(s.d)
      if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(path) }
      if (s.stroke) { ctx.strokeStyle = s.stroke; ctx.lineWidth = s.width; ctx.lineJoin = s.join || 'miter'; ctx.stroke(path) }
    }
    ctx.restore()
  }
  if (spot.x != null) {
    ctx.save(); ctx.translate(spot.x, spot.y)
    const pin = new Path2D(PIN.path)
    ctx.fillStyle = palette.pin; ctx.fill(pin); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = palette.pinEdge; ctx.stroke(pin)
    ctx.beginPath(); ctx.arc(PIN.hole.cx, PIN.hole.cy, PIN.hole.r, 0, Math.PI * 2); ctx.fillStyle = palette.pinEdge; ctx.fill()
    ctx.restore()
  }
  ctx.restore()
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = palette.stage
  const measure = (s, size) => { ctx.font = sheetFont(size); return ctx.measureText(s).width }
  const title = fitLines(meta.artist, w - 120, [80, 66, 54], 2, measure)
  ctx.font = sheetFont(title.size)
  title.lines.slice(0, 2).forEach((line, i) => ctx.fillText(fit(ctx, line, w - 120), w / 2, 120 + i * title.size * 1.1))
  ctx.fillStyle = palette.words; ctx.font = "500 32px 'DM Mono', ui-monospace, monospace"
  ctx.fillText(fit(ctx, meta.where, w - 120), w / 2, 270)
  ctx.fillText(fit(ctx, meta.spot || 'Where I was', w - 120), w / 2, h - 110)
  ctx.font = "400 28px 'DM Mono', ui-monospace, monospace"
  ctx.fillText('settracker', w / 2, h - 50)
  return canvas
}
