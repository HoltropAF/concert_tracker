// * Colours of the bottom bar for every accent, colour theme and dark/light mode.
// * The whole app is drawn dark and then recoloured with CSS filters (hue themes rotate
// * the hue, light mode inverts), so this picks the colours you should SEE, finds the
// * colours to draw so the filters produce them, and checks the contrast of the result.

export const THEME_DEG = { purple: 0, blue: -50, green: -145, red: 90, orange: 130, rose: 75, amber: 142, afterglow: 32 }
// * Rose, Amber and Afterglow are saved as an accent on the purple theme. The whole app is drawn
// * in violet, so they turn every colour the same way the other themes do.
export const lookTheme = settings => {
  const theme = settings?.colorTheme || 'purple'
  const accent = settings?.accentColor
  if (theme !== 'purple') return theme
  return accent === 'sky' ? 'blue' : ['rose', 'amber', 'afterglow'].includes(accent) ? accent : theme
}
const PAGE = '#0c0c14'

const clamp = v => Math.max(0, Math.min(255, v))
export const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
export const rgbToHex = rgb => '#' + rgb.map(v => Math.round(clamp(v)).toString(16).padStart(2, '0')).join('')

function rotate(rgb, deg) {
  if (!deg) return rgb
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
  const m = [
    [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928],
    [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283],
    [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072],
  ]
  return m.map(r => clamp(r[0] * rgb[0] + r[1] * rgb[1] + r[2] * rgb[2]))
}
const gray = rgb => { const y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; return [y, y, y] }
const invert = rgb => rgb.map(v => 255 - v)

// * What the screen shows for a drawn colour.
export function shownColour(hex, { light = false, theme = 'purple' } = {}) {
  let c = hexToRgb(hex)
  if (light) c = rotate(invert(c), 180)
  if (theme === 'mono') c = gray(c)
  else c = rotate(c, THEME_DEG[theme] || 0)
  return rgbToHex(c)
}
// * The colour to draw so that the filters show `target` (as close as the filters allow).
function drawnFor(target, { light, theme }) {
  let c = hexToRgb(target)
  if (theme !== 'mono') c = rotate(c, -(THEME_DEG[theme] || 0))
  if (light) c = invert(rotate(c, 180))
  return rgbToHex(c)
}

const channel = v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
export const contrast = (a, b) => {
  const lum = hex => { const [r, g, bl] = hexToRgb(hex).map(channel); return 0.2126 * r + 0.7152 * g + 0.0722 * bl }
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

function toHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => v / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  if (!d) return { h: 0, s: 0, l: l * 100 }
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)) * 100, l: l * 100 }
}
function hsl(h, s, l) {
  const S = Math.max(0, Math.min(100, s)) / 100, L = Math.max(0, Math.min(100, l)) / 100
  const k = n => (n + h / 30) % 12, a = S * Math.min(L, 1 - L)
  return rgbToHex([0, 8, 4].map(n => 255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))))
}

// * Moves the lightness towards white (+) or black (-) until the SHOWN colour has at least
// * `min` contrast on the shown background.
function fit(h, s, l, on, min, direction, mode) {
  let drawn = drawnFor(hsl(h, s, l), mode)
  for (let i = 0; i < 60 && contrast(shownColour(drawn, mode), on) < min; i++) {
    l += direction * 2
    drawn = drawnFor(hsl(h, s, l), mode)
  }
  return drawn
}

export function barPalette(accentHex = '#a78bfa', { light = false, theme = 'purple' } = {}) {
  const mode = { light: !!light, theme: theme || 'purple' }
  // The hue you see for the accent: rotated by the colour theme; mono has none.
  const themed = shownColour(accentHex, { light: false, theme: mode.theme })
  const { h } = toHsl(themed)
  const k = mode.theme === 'mono' ? 0 : 1
  const barTarget = light ? hsl(h, 100 * k, 94) : hsl(h, 47 * k, 15)
  const bar = drawnFor(barTarget, mode)
  const shownBar = shownColour(bar, mode)
  const btn = PAGE
  const shownBtn = shownColour(btn, mode)
  const dir = light ? -1 : 1
  const ic = fit(h, 34 * k, light ? 44 : 74, shownBar, 4.8, dir, mode)
  const on = fit(h, (light ? 58 : 100) * k, light ? 30 : 90, shownBar, 7, dir, mode)
  // The accent (line, ring, compass) keeps its own colour and only darkens or lightens when needed.
  const acc = toHsl(themed)
  let line = fit(h, acc.s * k, light ? 55 : acc.l, shownBar, 3, dir, mode)
  if (contrast(shownColour(line, mode), shownBtn) < 3) line = fit(h, acc.s * k, light ? 45 : acc.l, shownBtn, 3, dir, mode)
  const [r, g, b] = hexToRgb(line)
  return { bar, line, ic, on, btn, compass: line, tint: `rgba(${r}, ${g}, ${b}, 0.25)` }
}

// * The hue you see for an accent under a colour theme (degrees).
export function hueOfAccent(accentHex, theme = 'purple') {
  return toHsl(shownColour(accentHex, { theme })).h
}
