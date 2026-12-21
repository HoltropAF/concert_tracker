// * Your all-time faves in the order you ranked them, number 1 first. The order is a list of show ids
// * in the settings. A fave that is not in the list yet (just marked, or from before ranking existed)
// * goes below the ranked ones, oldest first, and ids of shows that are no longer faves are ignored.
export function rankFaves(faves, order = []) {
  const at = id => { const i = order.indexOf(id); return i < 0 ? Infinity : i }
  return [...faves].sort((a, b) => at(a.id) - at(b.id) || String(a.date).localeCompare(String(b.date)))
}

// * The new order after moving one fave up (-1) or down (+1); the same order at either end.
export function moveFave(ranked, id, dir) {
  const ids = ranked.map(c => c.id)
  const i = ids.indexOf(id), j = i + dir
  if (i < 0 || j < 0 || j >= ids.length) return ids
  ;[ids[i], ids[j]] = [ids[j], ids[i]]
  return ids
}
