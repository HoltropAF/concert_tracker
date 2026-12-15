// * Ticket stub helpers. Pure, so the tear-off rules can be tested.
const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)

// * 'animate': the show just became attended (within the last 7 days) and has not torn
// *            yet; 'silent': older, mark it torn without a show; 'none': not attended
// *            (wishlist, upcoming, undated) or already torn.
export function tearState(concert, today, torn) {
  if (!concert || concert.wishlist || !validDate(concert.date)) return 'none'
  const day = concert.date.slice(0, 10)
  if (day >= today) return 'none'
  if (torn?.has(concert.id)) return 'none'
  const days = Math.round((Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) - Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10))) / 86400000)
  return days <= 7 ? 'animate' : 'silent'
}

export const TORN_KEY = 'settracker.stubs.torn.v1'
export function readTorn(storage, scope) {
  try { const v = JSON.parse(storage?.getItem(`${TORN_KEY}:${scope || 'guest'}`) || '[]'); return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string' || typeof x === 'number') : []) } catch { return new Set() }
}
export function markTorn(storage, scope, id) {
  const set = readTorn(storage, scope); set.add(id)
  try { storage?.setItem(`${TORN_KEY}:${scope || 'guest'}`, JSON.stringify([...set].slice(-500))) } catch { /* private mode */ }
}
export function clearTorn(storage, scope) { try { storage?.removeItem(`${TORN_KEY}:${scope || 'guest'}`) } catch { /* private mode */ } }
