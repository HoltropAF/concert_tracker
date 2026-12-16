// * "Most seen" on the Songs page: how many times the song was in a setlist you saw.
// * Ties go to songs from a cried-at or a top-rated show, then A-Z. Returns a comparator
// * for entries shaped { name, count, criedFor, topRated }.
export const songRank = e => (e.criedFor ? 2 : 0) + (e.topRated ? 1 : 0)
export const byMostSeen = (a, b) => (b.count - a.count) || (songRank(b) - songRank(a)) || String(a.name).localeCompare(String(b.name))
