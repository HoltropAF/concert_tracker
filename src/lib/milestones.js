// * Which celebrations has the user earned? Pure functions over the concert list, so
// * they work the same for guests, signed-in users and after a restore. Only the
// * "already celebrated" ids are stored (locally), never the progress itself.

export const SHOW_STEPS = [1, 10, 25, 50, 100]

const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)

// * A show counts once: attended (not wishlist), a real date before `today`, unique id.
export function attendedShows(concerts, today) {
  const seen = new Set()
  const out = []
  for (const c of Array.isArray(concerts) ? concerts : []) {
    if (!c || c.wishlist || !validDate(c.date) || c.date.slice(0, 10) >= today) continue
    if (c.id != null) { if (seen.has(c.id)) continue; seen.add(c.id) }
    out.push(c)
  }
  return out
}

// * Every 50th show after the 100th keeps celebrating, as the app always did.
export function reachedMilestones(concerts, { today, ratingMax = 5 } = {}) {
  const shows = attendedShows(concerts, today)
  const ids = new Set()
  const count = shows.length
  for (const step of SHOW_STEPS) if (count >= step) ids.add(`shows-${step}`)
  for (let n = 150; n <= count; n += 50) ids.add(`shows-${n}`)
  if (shows.some(c => c.type === 'festival')) ids.add('first-festival')
  const top = Number(ratingMax) || 5
  if (shows.some(c => Number(c.rating) >= top)) ids.add('perfect-rating')
  return ids
}

export function newMilestones(reached, celebrated) {
  const done = celebrated instanceof Set ? celebrated : new Set(celebrated || [])
  return [...reached].filter(id => !done.has(id))
}

export function milestoneLabel(id) {
  if (id === 'shows-1') return 'your first show'
  if (id === 'first-festival') return 'your first festival'
  if (id === 'perfect-rating') return 'a perfect rating'
  const match = /^shows-(\d+)$/.exec(id)
  return match ? `${match[1]} shows` : id
}

// * First look at a device: everything already earned is quietly marked as celebrated,
// * so an existing library never replays old confetti. After that, one new milestone
// * celebrates normally; several at once (a restore, a big sync) become one summary.
export function planCelebration(reached, celebrated) {
  if (celebrated == null) return { kind: 'catchup', mark: [...reached] }
  const fresh = newMilestones(reached, celebrated)
  if (fresh.length === 0) return { kind: 'none', mark: [] }
  if (fresh.length === 1) return { kind: 'single', id: fresh[0], mark: fresh }
  return { kind: 'summary', count: fresh.length, mark: fresh }
}

export const CELEBRATED_KEY = 'settracker.celebrated.v1'
export const celebratedKey = scope => `${CELEBRATED_KEY}:${scope || 'guest'}`

export function readCelebrated(storage, scope) {
  try {
    const raw = storage?.getItem(celebratedKey(scope))
    if (raw == null) return null
    const list = JSON.parse(raw)
    return Array.isArray(list) ? new Set(list.filter(x => typeof x === 'string')) : null
  } catch { return null }
}

export function writeCelebrated(storage, scope, set) {
  try { storage?.setItem(celebratedKey(scope), JSON.stringify([...set])) } catch { /* private mode */ }
}
