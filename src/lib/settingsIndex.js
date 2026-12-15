// * What the Settings search can find. Each entry points at a Settings page and,
// * where one exists, the group inside it that should open. `words` are extra
// * search terms people might type.
export const SETTINGS_INDEX = [
  { label: 'Show defaults', page: 'logging', section: 'g-app', words: 'rating system stars 5 10 default country map view' },
  { label: 'Notifications', page: 'logging', section: 'g-notifications', words: 'today birthdays on this day memories bubble' },
  { label: 'Show day', page: 'logging', section: 'g-show-day', words: 'ready to go checklist vip time' },
  { label: 'Setlist', page: 'logging', section: 'p-setlist', words: 'songs setlist.fm encore' },
  { label: 'Categories and tags', page: 'logging', words: 'genre language venue size tags lists' },
  { label: 'Theme & colors', page: 'appearance', section: 'p-colors', words: 'dark light mode accent colour color theme violet rose amber sky afterglow' },
  { label: 'Year in review', page: 'review', words: 'wrapped slides top artists venues share image annual summary' },
  { label: 'Badges', page: 'badges', words: 'achievements medals progress milestones earned' },
  { label: 'Birthday', page: 'account', words: 'profile date of birth party hat surprise' },
  { label: 'Fun & motion', page: 'appearance', section: 'g-fun', words: 'animations haptics vibration celebrations confetti seasonal snow reduce motion effects easter' },
  { label: 'Animations', page: 'appearance', section: 'g-fun', words: 'reduce motion movement effects' },
  { label: 'Mood colours', page: 'appearance', section: 'g-fun', words: 'glow stage light cover photo gradient colour theme' },
  { label: 'Haptics', page: 'appearance', section: 'g-fun', words: 'vibration vibrate buzz' },
  { label: 'Celebrations', page: 'appearance', section: 'g-fun', words: 'confetti milestones' },
  { label: 'Seasons', page: 'appearance', section: 'g-fun', words: 'which seasons available now coming next dates preview switch ' },
  { label: 'Seasonal touches', page: 'appearance', section: 'g-fun', words: 'snow december winter halloween easter valentine fireworks new year summer festival kings day sinterklaas' },
  { label: 'Opening defaults', page: 'appearance', section: 'g-open', words: 'start tab opening view' },
  { label: 'Shows list', page: 'appearance', section: 'p-cards', words: 'cards compact photos sort' },
  { label: 'Artist pages', page: 'appearance', section: 'p-artist', words: 'gallery banner' },
  { label: 'Venue details', page: 'appearance', section: 'p-venue', words: 'venues map' },
  { label: 'Summary & stats', page: 'appearance', section: 'p-stats', words: 'statistics charts' },
  { label: 'Spotify', page: 'connections', words: 'connect playlist music' },
  { label: 'Concert search sources', page: 'connections', words: 'ticketmaster mojo venues lookup' },
  { label: 'Sync and offline', page: 'offline', words: 'queue saved changes connection' },
  { label: 'Backup and import', page: 'offline', words: 'export restore download json csv xlsx complete backup' },
  { label: 'Photos and storage', page: 'offline', words: 'tickets files space unused' },
  { label: 'Delete all data', page: 'offline', words: 'erase reset danger' },
  { label: 'Profile and sign out', page: 'account', words: 'account email initials log out' },
]

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

// * Every typed word must appear in the label or the extra words. Label matches first.
export function searchSettings(query, index = SETTINGS_INDEX, limit = 6) {
  const terms = norm(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  const hits = []
  for (const entry of index) {
    const label = norm(entry.label)
    const haystack = `${label} ${norm(entry.words)}`
    if (!terms.every(t => haystack.includes(t))) continue
    hits.push({ entry, score: terms.every(t => label.includes(t)) ? 0 : 1 })
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, limit).map(h => h.entry)
}
