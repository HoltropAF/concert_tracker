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

export function paintBackdrop(ctx, w, h, accent = '#a78bfa') {
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#0c0c14'); g.addColorStop(1, '#241d46')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  const glow = ctx.createRadialGradient(w * 0.85, h * 0.1, 10, w * 0.85, h * 0.1, w * 0.7)
  glow.addColorStop(0, accent + '55'); glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h)
}

const DISPLAY = "'Syne', 'DM Sans', system-ui, sans-serif"
const BODY = "'DM Sans', system-ui, sans-serif"
const MONO = "'DM Mono', ui-monospace, monospace"

export function drawReviewImage(review, accent = '#a78bfa') {
  const w = 1080, h = 1350, pad = 80
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  paintBackdrop(ctx, w, h, accent)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = accent; ctx.font = `600 34px ${MONO}`
  ctx.fillText('YEAR IN REVIEW', pad, 130)
  ctx.fillStyle = '#e2e0ff'; ctx.font = `800 190px ${DISPLAY}`
  ctx.fillText(String(review.year), pad, 320)
  ctx.font = `700 64px ${DISPLAY}`
  ctx.fillText(`${review.shows} show${review.shows === 1 ? '' : 's'}`, pad, 420)
  ctx.fillStyle = '#9491b8'; ctx.font = `400 36px ${BODY}`
  const bits = [`${review.concerts} concert${review.concerts === 1 ? '' : 's'}`, `${review.festivals} festival${review.festivals === 1 ? '' : 's'}`, review.countries.length ? `${review.countries.length} countr${review.countries.length === 1 ? 'y' : 'ies'}` : null].filter(Boolean)
  ctx.fillText(bits.join('  ·  '), pad, 480)

  let y = 590
  const block = (title, lines) => {
    if (!lines.length) return
    ctx.fillStyle = accent; ctx.font = `600 30px ${MONO}`; ctx.fillText(title.toUpperCase(), pad, y); y += 58
    ctx.fillStyle = '#e2e0ff'; ctx.font = `700 46px ${DISPLAY}`
    for (const line of lines) { ctx.fillText(fit(ctx, line, w - pad * 2), pad, y); y += 64 }
    y += 34
  }
  block('Top artists', review.topArtists.map((a, i) => `${i + 1}. ${a.name}${a.count > 1 ? `  ×${a.count}` : ''}`))
  block('Top venues', review.topVenues.slice(0, 2).map(v => `${v.name}${v.count > 1 ? `  ×${v.count}` : ''}`))
  if (review.best) block('Best show', [`${review.best.artist}  ${'★'.repeat(Math.min(10, review.best.rating))}`])
  ctx.fillStyle = '#6b6a8f'; ctx.font = `400 28px ${MONO}`
  ctx.fillText('settracker', pad, h - 70)
  return canvas
}

export async function shareCanvas(canvas, filename, title = 'My year in shows') {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return 'failed'
  const file = new File([blob], filename, { type: 'image/png' })
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return 'shared' }
  } catch (err) { if (err?.name === 'AbortError') return 'cancelled' }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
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
export function drawSlideImage(content, colour, label) {
  const w = 1080, h = 1920, pad = 90
  const canvas = newCanvas(w, h), ctx = canvas.getContext('2d')
  ctx.fillStyle = colour.bg; ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = colour.fg
  drawFlatArt(ctx, content.art, w - pad - 150, 250, 300, colour.fg, colour.bg)
  ctx.font = "600 46px 'DM Mono', ui-monospace, monospace"
  ctx.fillText(String(content.kicker).toUpperCase(), pad, 560)
  let y = 780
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
  ctx.font = "500 38px 'DM Mono', ui-monospace, monospace"; ctx.fillStyle = colour.fg + 'cc'
  ctx.fillText(`settracker · ${label}`, pad, h - 110)
  return canvas
}

// * Share several pictures together (for example a two-picture collage), or download them.
export async function shareCanvases(canvases, baseName, title) {
  const blobs = await Promise.all(canvases.map(c => new Promise(resolve => c.toBlob(resolve, 'image/png'))))
  if (blobs.some(b => !b)) return 'failed'
  const files = blobs.map((b, i) => new File([b], canvases.length > 1 ? `${baseName}-${i + 1}.png` : `${baseName}.png`, { type: 'image/png' }))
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
