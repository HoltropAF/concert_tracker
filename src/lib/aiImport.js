// * "Import from an AI": the app gives you a prompt to copy, you give it to an AI together
// * with your own concert list, and paste the answer back. Nothing is sent anywhere by the
// * app; the answer is read here, checked line by line and shown to you before anything is saved.
// *
// * The format, one show per line, fields separated by "|":
// *   date | artist | venue | city | country | type | rating | notes
// *   2023-10-14 | The National | AFAS Live | Amsterdam | Netherlands | concert | 4 | Great night
// * Only date and artist are needed (the date may be left empty for "Want to go"). `type` is
// * concert or festival, `rating` a whole number 1-5, `notes` a short text.

export const FORMAT_NAME = 'settracker import v1'

export const IMPORT_PROMPT = `I want to import my concert history into an app. Use the list of concerts and festivals I give you below (or that you already know about me) and reply with ONLY one code block in exactly this format, nothing before or after it:

${FORMAT_NAME}
date | artist | venue | city | country | type | rating | notes
2023-10-14 | The National | AFAS Live | Amsterdam | Netherlands | concert | 4 | Great night
2023-08-18 | Lowlands | Walibi Holland | Biddinghuizen | Netherlands | festival | 5 |

Rules:
- One show per line, fields separated by the | character, no extra columns.
- date is YYYY-MM-DD. If you do not know the exact day, leave that show out.
- For a festival, put the festival name in the artist column and the first day in date.
- type is concert or festival. rating is a whole number from 1 to 5, or empty. notes is short, or empty.
- Leave a field empty when you do not know it. Never invent shows, venues or ratings.
- Do not use the | character inside a field.

My list:
`

// * Want to go gets its own prompt: shows without a date are kept, and it asks for the sale time.
export const WISHLIST_PROMPT = `Make my concert wish list for an app. Use what I give you below (artists, tour posts, posters, screenshots) and reply with ONLY one code block in exactly this format, nothing before or after it:

${FORMAT_NAME}
date | artist | venue | city | country | type | tickets on sale
2027-03-14 | Stray Kids | GelreDome | Arnhem | Netherlands | concert | 2027-01-08 10:00
 | BTS | | | | concert |

Rules:
- One show per line, fields separated by the | character, no extra columns.
- Keep every artist, also without a date. Leave the date empty then.
- date is YYYY-MM-DD. For a festival, put the festival name in the artist column and the first day in date.
- type is concert or festival.
- tickets on sale is when ticket sales start, as YYYY-MM-DD HH:MM in my local time, or empty.
- Leave a field empty when you do not know it. Never guess or invent a date, venue or sale time.
- Do not use the | character inside a field.

My list:
`

export const promptFor = status => status === 'wishlist' ? WISHLIST_PROMPT : IMPORT_PROMPT

export const STATUSES = [
  { id: 'past', label: 'I went', hint: 'Shows you already saw (dates before today)' },
  { id: 'upcoming', label: 'I have tickets', hint: 'Shows coming up (today or later)' },
  { id: 'wishlist', label: 'Want to go', hint: 'Artists and tours, date or not' },
]

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = n => String(n).padStart(2, '0')
function validDate(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d))
  return y >= 1900 && y <= 2100 && dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}
// * ISO first; year/month/day and day-month-year (day first, as in Europe) are accepted too; "14 Oct 2023" as well.
export function parseDate(value) {
  const s = String(value || '').trim()
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s)
  let y, mo, d
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3] }
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) { y = +m[3]; mo = +m[2]; d = +m[1] }
  else if ((m = /^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s))) { y = +m[3]; mo = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; d = +m[1] }
  else return null
  return mo >= 1 && validDate(y, mo, d) ? `${y}-${pad(mo)}-${pad(d)}` : null
}

const clip = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n)
const key = v => String(v || '').trim().toLowerCase()

// * Reads the pasted text. Tolerates code fences, a header line, bullets, numbering and markdown tables.
// * "2027-01-08 10:00" or a date alone (10:00, as the add form does). '' when empty, null when unreadable.
export function parseSaleTime(value) {
  const s = String(value || '').trim()
  if (!s) return ''
  const m = s.match(/^(.+?)(?:(?:\s+|T)(\d{1,2}):(\d{2}))?$/)
  const date = m && parseDate(m[1].replace(/,$/, ''))
  const h = Number(m?.[2] ?? 10), min = Number(m?.[3] ?? 0)
  return date && h < 24 && min < 60 ? `${date}T${pad(h)}:${pad(min)}` : null
}
// * `status` is past | upcoming | wishlist; `today` is YYYY-MM-DD; `existing` are the shows already saved.
export function parseImport(text, { status = 'past', today, existing = [] } = {}) {
  const rows = []
  const seen = new Set(existing.map(c => `${key(c?.artist)}|${String(c?.date || '').slice(0, 10)}`))
  String(text || '').split(/\r?\n/).forEach((raw, index) => {
    let line = raw.trim()
    if (!line || line.startsWith('```') || line.startsWith('#') || key(line).startsWith('settracker import')) return
    line = line.replace(/^([-*•]\s+|\d+[.)]\s+)/, '')
    if (/^[\s|:-]+$/.test(line)) return
    // A markdown table row is wrapped in pipes. A Want to go line without a date and with an empty
    // last field looks the same, so there the first cell inside must be a date or empty.
    const first = line.slice(1).split('|')[0].trim()
    const table = line.length > 1 && line.startsWith('|') && line.endsWith('|') && (status !== 'wishlist' || !first || /^date$/i.test(first) || parseDate(first) !== null)
    const cells = (line.includes('|') ? (table ? line.slice(1, -1) : line).split('|') : line.split('\t')).map(c => c.trim())
    if (/^date$/i.test(cells[0]) && /artist/i.test(cells[1] || '')) return
    const row = { line: index + 1, raw: line, errors: [], duplicate: false, show: null }
    rows.push(row)
    if (cells.length < 2) { row.errors.push('Needs at least a date and an artist, separated by |'); return }
    const [dateText, artist, venue = '', city = '', country = '', typeText = '', ratingText = '', ...notes] = cells
    let date = null
    if (!dateText) { if (status === 'wishlist') date = '9999-12-31'; else row.errors.push('The date is empty') }
    else { date = parseDate(dateText); if (!date) row.errors.push(`"${clip(dateText, 20)}" is not a date (use YYYY-MM-DD)`) }
    if (!clip(artist, 120)) row.errors.push('The artist is empty')
    const type = key(typeText) === '' ? 'concert' : /^fest/.test(key(typeText)) ? 'festival' : key(typeText) === 'concert' ? 'concert' : null
    if (!type) row.errors.push(`type "${clip(typeText, 20)}" should be concert or festival`)
    // In the seventh column a Want to go list has the sale time; a lone digit is an old-style rating.
    let ticketSaleAt = ''
    if (status === 'wishlist' && !/^[1-5]$/.test(ratingText)) {
      ticketSaleAt = parseSaleTime(ratingText)
      if (ticketSaleAt === null) row.errors.push(`"${clip(ratingText, 30)}" is not a sale time (use YYYY-MM-DD HH:MM)`)
    }
    let rating = null
    if (status !== 'wishlist' && ratingText) {
      const r = Number(ratingText)
      if (Number.isInteger(r) && r >= 1 && r <= 5) rating = r
      else row.errors.push(`rating "${clip(ratingText, 10)}" should be a whole number from 1 to 5`)
    }
    if (date && date !== '9999-12-31' && today) {
      if (status === 'past' && date >= today) row.errors.push('This date is not in the past, but you chose "I went"')
      if (status === 'upcoming' && date < today) row.errors.push('This date is in the past, but you chose "I have tickets"')
    }
    if (row.errors.length) return
    const dupKey = `${key(artist)}|${date}`
    row.duplicate = seen.has(dupKey)
    seen.add(dupKey)
    row.show = { date, artist: clip(artist, 120), venue: clip(venue, 120), city: clip(city, 80), country: clip(country, 80), type, rating, notes: clip(notes.join(' | '), 500), ...(ticketSaleAt ? { ticketSaleAt } : {}) }
  })
  const valid = rows.filter(r => r.show && !r.duplicate)
  return { rows, valid, errors: rows.filter(r => r.errors.length), duplicates: rows.filter(r => r.duplicate) }
}

// * The show object in the same shape the add form saves (a c-<time>-<random> id like the form makes).
export function buildConcert(show, status, { now = new Date(), id = `c-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}` } = {}) {
  return {
    id, artist: show.artist, date: show.date, endDate: '', venue: show.venue, room: '', city: show.city, country: show.country,
    type: show.type, wishlist: status === 'wishlist', tour: '', support: [], friends: [], solo: false,
    rating: status === 'past' ? show.rating : null, tickets: [], merch: [], notes: show.notes,
    ticketType: null, ticketAddons: [], genre: null, subgenre: null, language: [], venueSize: null, seenAs: 'Headliner',
    acts: [], attendanceMode: 'in_person', onlineType: 'concert', platform: '',
    ...(status === 'upcoming' ? { bookedAt: now.toISOString() } : {}),
    ...(status === 'wishlist' && show.ticketSaleAt ? { ticketSaleAt: show.ticketSaleAt } : {}),
  }
}
