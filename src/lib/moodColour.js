// * Picks the dominant colour of a cover photo, locally, from a small RGBA sample.
// * No network, no library. Pixels that are nearly grey, black or white are ignored so a
// * dark stage photo still yields its coloured lights.

const toHex = n => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')

export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s, l }
}

// * Returns { hex, h, s, l } or null when the image has no usable colour.
export function dominantColour(data, step = 4) {
  if (!data || data.length < 4) return null
  const buckets = new Array(12).fill(null).map(() => ({ weight: 0, r: 0, g: 0, b: 0 }))
  for (let i = 0; i + 3 < data.length; i += 4 * step) {
    const a = data[i + 3]
    if (a < 128) continue
    const { h, s, l } = rgbToHsl(data[i], data[i + 1], data[i + 2])
    if (s < 0.25 || l < 0.12 || l > 0.9) continue
    const weight = s * (1 - Math.abs(l - 0.5))
    const bucket = buckets[Math.floor(h / 30) % 12]
    bucket.weight += weight; bucket.r += data[i] * weight; bucket.g += data[i + 1] * weight; bucket.b += data[i + 2] * weight
  }
  const best = buckets.reduce((a, b) => (b.weight > a.weight ? b : a))
  if (best.weight <= 0) return null
  const r = best.r / best.weight, g = best.g / best.weight, b = best.b / best.weight
  const hsl = rgbToHsl(r, g, b)
  return { hex: `#${toHex(r)}${toHex(g)}${toHex(b)}`, ...hsl }
}

// * Keeps the glow readable: never too dark to see, never so light it washes out text.
export function moodHex(colour) {
  if (!colour) return null
  const { h, s } = colour
  const l = Math.max(0.45, Math.min(0.6, colour.l))
  const sat = Math.max(0.5, Math.min(0.85, s))
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return `#${toHex((r + m) * 255)}${toHex((g + m) * 255)}${toHex((b + m) * 255)}`
}
