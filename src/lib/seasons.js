// * Date windows for seasonal touches. Every window is inclusive, uses the device's
// * local calendar date, and may wrap the new year (Dec 1 – Jan 6). Add a season by
// * adding one entry here and one effect in FunLayer / useSeasonal.
// * Preview any season while testing by opening the app with ?season=halloween (or
// * ?season=birthday); the choice is never stored.

const md = (month, day) => ({ month, day })
const range = (start, end) => ({ start, end })

// Anonymous Gregorian algorithm for Easter Sunday.
export function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const dayStart = date => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
// Good Friday through Easter Monday, plus the week before so the egg can be found.
const easterWindow = date => {
  const easter = dayStart(easterSunday(date.getFullYear()))
  const today = dayStart(date)
  return today >= easter - 7 * 86400000 && today <= easter + 86400000
}

export const SEASONS = [
  { id: 'snow', ...range(md(12, 1), md(1, 6)) },
  { id: 'newyear', ...range(md(1, 1), md(1, 1)) },
  { id: 'valentine', ...range(md(2, 8), md(2, 14)) },
  { id: 'kingsday', ...range(md(4, 27), md(4, 27)) },
  { id: 'easter', test: easterWindow },
  { id: 'summer', ...range(md(6, 1), md(8, 31)) },
  { id: 'halloween', ...range(md(10, 25), md(10, 31)) },
  { id: 'sinterklaas', ...range(md(12, 5), md(12, 5)) },
]

const key = (month, day) => month * 100 + day

export function inWindow(date, window) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return false
  if (window.test) return window.test(date)
  const today = key(date.getMonth() + 1, date.getDate())
  const start = key(window.start.month, window.start.day)
  const end = key(window.end.month, window.end.day)
  return start <= end ? today >= start && today <= end : today >= start || today <= end
}

// * `preview` is the id from ?season=; it forces that one season on.
export function readPreview(search) {
  if (search === undefined && previewOverride) return previewOverride
  if (search === undefined) search = typeof location !== 'undefined' ? location.search : ''
  try {
    const value = new URLSearchParams(search).get('season')
    return value && /^[a-z]+$/.test(value) ? value : null
  } catch { return null }
}

export function activeSeasons(date = new Date(), preview = null) {
  const active = SEASONS.filter(season => inWindow(date, season)).map(s => s.id)
  if (preview && SEASONS.some(s => s.id === preview) && !active.includes(preview)) active.push(preview)
  return active
}

export const isSeasonActive = (id, date = new Date(), preview = readPreview()) => activeSeasons(date, preview).includes(id)
export const snowSeasonActive = (date = new Date()) => isSeasonActive('snow', date)

// * Names and icons for the info strip and the Seasons panel.
export const SEASON_INFO = {
  snow: { icon: '❄', label: 'Snow' },
  newyear: { icon: '🎆', label: 'New Year' },
  valentine: { icon: '💘', label: 'Valentine' },
  kingsday: { icon: '🧡', label: 'King’s Day' },
  easter: { icon: '🥚', label: 'Easter' },
  summer: { icon: '☀', label: 'Festival season' },
  halloween: { icon: '🎃', label: 'Halloween' },
  sinterklaas: { icon: '🎁', label: 'Sinterklaas' },
}

// * Preview: the Seasons sheet can switch one season on for a few seconds so you can see
// * what it does. Kept in memory only; the ?season= address still works too.
let previewOverride = null
let previewTimer = null
const previewListeners = new Set()
export function setPreviewSeason(id, ms = 8000) {
  previewOverride = id || null
  clearTimeout(previewTimer)
  previewListeners.forEach(fn => fn(previewOverride))
  if (id) previewTimer = setTimeout(() => setPreviewSeason(null), ms)
}
export const subscribePreview = fn => { previewListeners.add(fn); return () => previewListeners.delete(fn) }

const DAY = 86400000
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate())

// * Where a season stands right now: active (with days left) or its next start. Dates are
// * on the device's calendar. `from` and `to` are the first and last day of the window.
export function seasonStatus(season, now = new Date()) {
  const today = startOfDay(now)
  const windows = []
  for (const y of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
    if (season.test) {
      const e = startOfDay(easterSunday(y))
      windows.push([new Date(e.getTime() - 7 * DAY), new Date(e.getTime() + DAY)])
    } else {
      const wraps = key(season.start.month, season.start.day) > key(season.end.month, season.end.day)
      windows.push([new Date(y, season.start.month - 1, season.start.day), new Date(y + (wraps ? 1 : 0), season.end.month - 1, season.end.day)])
    }
  }
  const [from, to] = windows.find(([, end]) => today.getTime() <= end.getTime())
  const active = today.getTime() >= from.getTime()
  return { active, from, to, startsIn: active ? 0 : Math.round((from - today) / DAY), endsIn: active ? Math.round((to - today) / DAY) : null }
}

const SHORT = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export const windowText = status => status.from.getTime() === status.to.getTime() ? SHORT(status.from) : `${SHORT(status.from)} – ${SHORT(status.to)}`
