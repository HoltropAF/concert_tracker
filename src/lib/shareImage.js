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
