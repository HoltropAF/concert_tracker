import { endedToday } from './showOver.js'
// * The needle's pick: one random night you attended (never a wish, an upcoming or a cancelled show).
export function pickPastShow(concerts, today, skipId = null, random = Math.random) {
  const past = (Array.isArray(concerts) ? concerts : []).filter(c => c && !c.wishlist && !c.cancelled && c.date && (c.date < today || endedToday(c, today)))
  const other = past.filter(c => c.id !== skipId)
  const from = other.length ? other : past
  return from.length ? from[Math.min(from.length - 1, Math.floor(random() * from.length))] : null
}
