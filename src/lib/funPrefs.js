// * "Fun & motion" preferences. Stored on this device only (localStorage), because
// * vibration and animation are properties of the phone, not of the library. They
// * apply immediately and are NOT part of the Settings Save bar.
// * Every effect asks `effectAllowed()` first, so Reduce Motion is honoured in one place:
// * the system setting (prefers-reduced-motion) and the in-app "Animations" switch both
// * switch every effect off.

export const FUN_KEY = 'settracker.fun.v1'
export const FUN_DEFAULTS = Object.freeze({
  animations: true,
  haptics: true,
  celebrations: true,
  seasonal: true,
  mood: true, // stage-light glow from the cover photo's colour (static, not motion)
  afterglow: false, // easter egg: secret accent colour unlocked
  // Which easter eggs this device has found (they unlock secret badges).
  eggVersion: false, eggKonami: false, eggLogo: false, eggEaster: false,
  trials: 0, // how often deleting a show took a badge with it (a secret badge)
  mutedSeasons: [], // season ids the user switched off in the Seasons sheet
})
export const FUN_TOGGLES = ['animations', 'haptics', 'celebrations', 'seasonal', 'mood']

// * Pure: merges whatever was stored over the defaults, ignoring anything malformed.
export function parseFunPrefs(raw) {
  let stored = null
  try { stored = raw ? JSON.parse(raw) : null } catch { stored = null }
  const out = { ...FUN_DEFAULTS }
  if (stored && typeof stored === 'object') {
    for (const key of Object.keys(FUN_DEFAULTS)) {
      if (key === 'trials') { if (Number.isInteger(stored[key]) && stored[key] > 0) out[key] = stored[key] }
      else if (typeof stored[key] === 'boolean') out[key] = stored[key]
      else if (key === 'mutedSeasons' && Array.isArray(stored[key])) out[key] = stored[key].filter(x => typeof x === 'string')
    }
  }
  return out
}

// * Pure: can this kind of effect play right now? `animations` is the in-app Reduce
// * Motion switch (off = reduced). Haptics, confetti and snow all need motion allowed.
export function effectAllowed(kind, prefs, systemReduced) {
  if (kind === 'mood') return prefs.mood === true // a still colour wash: fine with Reduce Motion
  if (systemReduced || !prefs.animations) return false
  if (kind === 'animations') return true
  return prefs[kind] === true
}

export function systemPrefersReducedMotion() {
  try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

let current = null
const listeners = new Set()

function load() {
  if (current) return current
  let raw = null
  try { raw = globalThis.localStorage?.getItem(FUN_KEY) } catch { raw = null }
  current = parseFunPrefs(raw)
  return current
}

export const getFunPrefs = () => load()

export function setFunPref(key, value) {
  if (!(key in FUN_DEFAULTS)) return
  if (key === 'mutedSeasons' ? !Array.isArray(value) : key === 'trials' ? !Number.isInteger(value) : typeof value !== 'boolean') return
  current = { ...load(), [key]: value }
  try { globalThis.localStorage?.setItem(FUN_KEY, JSON.stringify(current)) } catch { /* private mode */ }
  syncMotionAttribute()
  listeners.forEach(fn => fn(current))
}

export function subscribeFunPrefs(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const canPlay = kind => effectAllowed(kind, load(), systemPrefersReducedMotion())

// * CSS hook: html[data-motion="reduced"] switches every animation off.
export function syncMotionAttribute() {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.motion = canPlay('animations') ? 'full' : 'reduced'
}

export function watchSystemMotion() {
  syncMotionAttribute()
  try {
    const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
    const onChange = () => { syncMotionAttribute(); listeners.forEach(fn => fn(load())) }
    query?.addEventListener?.('change', onChange)
    return () => query?.removeEventListener?.('change', onChange)
  } catch { return () => {} }
}

// * Short vibration for taps, saves, deletes and rating stars. Silently skipped where
// * unsupported (iOS Safari, desktop) or when Reduce Motion / the Haptics switch is off.
const PATTERNS = { tick: 8, tap: 12, save: [10, 40, 10], delete: 22, star: 10, celebrate: [20, 50, 20, 50, 40] }
export function buzz(kind = 'tap') {
  try {
    if (!canPlay('haptics')) return false
    navigator.vibrate?.(typeof kind === 'number' ? kind : (PATTERNS[kind] ?? PATTERNS.tap))
    return typeof navigator.vibrate === 'function'
  } catch { return false }
}
