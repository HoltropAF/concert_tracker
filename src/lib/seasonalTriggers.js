// * Pure helpers for the seasonal touches, kept apart so they can be tested.

// * Festivals (not wishlist) that were not in the previous list: "added or attended".
export function newFestivalIds(previous, concerts) {
  const fresh = []
  for (const c of Array.isArray(concerts) ? concerts : []) {
    if (c && c.type === 'festival' && !c.wishlist && c.id != null && !previous.has(c.id)) fresh.push(c.id)
  }
  return fresh
}
export const festivalIds = concerts => new Set((Array.isArray(concerts) ? concerts : []).filter(c => c && c.type === 'festival' && !c.wishlist && c.id != null).map(c => c.id))

// * Once-a-year surprises: key like "newyear:2027".
export const onceKey = (name, date = new Date()) => `${name}:${date.getFullYear()}`

export const SEEN_KEY = 'settracker.seasonal.seen.v1'
export function readSeen(storage, scope) {
  try { const v = JSON.parse(storage?.getItem(`${SEEN_KEY}:${scope || 'guest'}`) || '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} }
}
export function markSeen(storage, scope, key) {
  const seen = readSeen(storage, scope)
  if (seen[key]) return false
  seen[key] = true
  try { storage?.setItem(`${SEEN_KEY}:${scope || 'guest'}`, JSON.stringify(seen)) } catch { /* private mode */ }
  return true
}
export function clearSeen(storage, scope) {
  try { storage?.removeItem(`${SEEN_KEY}:${scope || 'guest'}`) } catch { /* private mode */ }
}
