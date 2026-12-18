import { setlistSongs } from './setlistRows.js'

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const dated = c => !c.wishlist && c.date && c.date !== '9999-12-31'

// * The plot on "all the music": shows upwards, money downwards. 'all' gives one column per
// * logged year, a year gives its twelve months. A column with only upcoming shows is faded.
export function plotColumns(concerts, year, { costOf, isPast }) {
  const shows = concerts.filter(dated)
  const all = year === 'all'
  const keys = all
    ? [...new Set(shows.map(c => c.date.slice(0, 4)))].sort()
    : MONTHS.map((_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
  return keys.map((key, i) => {
    const inside = shows.filter(c => c.date.startsWith(key))
    const sum = list => Math.round(list.reduce((s, c) => s + costOf(c), 0))
    return {
      label: all ? `'${key.slice(2)}` : MONTHS[i],
      name: all ? key : new Date(`${key}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      count: inside.length,
      spent: sum(inside.filter(c => c.type !== 'festival')),
      festivals: sum(inside.filter(c => c.type === 'festival')),
      upcoming: inside.length > 0 && inside.every(c => !isPast(c.date)),
    }
  })
}

// * Past shows that still miss something, newest first. Festivals have no single setlist,
// * and photos only count when this account can add them.
export function unfinishedShows(concerts, { isPast, photos = false }) {
  return concerts
    .filter(c => dated(c) && isPast(c.endDate || c.date) && !/cancelled|postponed/i.test(c.discovery?.status || ''))
    .map(concert => ({
      concert,
      missing: [
        concert.type !== 'festival' && !concert.djSet && !setlistSongs(concert.setlist).length && 'setlist',
        !concert.rating && 'rating',
        photos && !concert.photo && 'photo',
      ].filter(Boolean),
    }))
    .filter(x => x.missing.length)
    .sort((a, b) => b.concert.date.localeCompare(a.concert.date))
}
