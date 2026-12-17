// * The "setlist sheet": the whole night as the taped paper on stage. Long nights get smaller
// * type and two columns, and are split over two pictures if they still do not fit.
import { isSectionRow } from './setlistRows.js'
import { wrapText } from './textWrap.js'

export const SHEET = { width: 1080, height: 1920, pad: 70, top: 430, bottom: 150 }
const SECTION_END = '__SECTION_END__'

// * Performers in the order they played -> printed lines: act names, headings and numbered songs.
export function sheetItems(performers, { criedSong = null, star = null } = {}) {
  const items = []
  const many = performers.filter(p => p.songs.some(r => !isSectionRow(r))).length > 1
  for (const p of performers) {
    if (!p.songs.some(r => !isSectionRow(r))) continue
    if (many) items.push({ type: 'act', text: p.name })
    let n = 0, running = null
    for (const row of p.songs) {
      if (isSectionRow(row)) {
        running = null
        if (row.label !== SECTION_END) items.push({ type: 'heading', text: row.label + (row.cried ? ' ♥' : '') })
        continue
      }
      const song = typeof row === 'string' ? { name: row } : row
      const label = song.sectionLabel
      if (label === SECTION_END) running = null
      else if (label && label !== running) { items.push({ type: 'heading', text: label }); running = label }
      const notes = [song.info, song.varies ? 'surprise' : null, song.guests?.length ? `with ${song.guests.join(', ')}` : null].filter(Boolean).join(' · ')
      items.push({ type: 'song', n: ++n, text: String(song.name || '') + (criedSong && song.name === criedSong ? ' ♥' : '') + (star && song.name === star.name && (p.key === '__headliner__' || !p.key ? '' : p.name) === star.performer ? ' ★' : ''), note: notes })
    }
  }
  return items
}

const LAYOUTS = [
  { columns: 1, size: 46 }, { columns: 1, size: 40 }, { columns: 1, size: 34 },
  { columns: 2, size: 32 }, { columns: 2, size: 28 }, { columns: 2, size: 24 },
]

function pack(items, { columns, size }, measure) {
  const width = (SHEET.width - SHEET.pad * 2 - (columns - 1) * 40) / columns
  const room = SHEET.height - SHEET.top - SHEET.bottom
  const lineHeight = Math.round(size * 1.3)
  const sized = items.map(it => {
    const lines = wrapText(it.text.toUpperCase(), width - (it.type === 'song' ? size * 2 : 0), s => measure(s, size))
    const note = it.note ? wrapText(it.note, width - size * 2, s => measure(s, size * 0.62)) : []
    const gap = it.type === 'song' ? 8 : Math.round(size * 0.9)
    return { ...it, lines, noteLines: note, height: lines.length * lineHeight + note.length * Math.round(size * 0.8) + gap }
  })
  const pages = [[[]]]
  let used = 0
  sized.forEach((it, i) => {
    // A heading or act name is never left alone at the foot of a column.
    const need = it.height + (it.type !== 'song' && sized[i + 1] ? sized[i + 1].height : 0)
    let page = pages[pages.length - 1]
    if (used && used + need > room) {
      if (page.length < columns) page.push([])
      else { pages.push([[]]); page = pages[pages.length - 1] }
      used = 0
    }
    page[page.length - 1].push({ ...it, y: used })
    used += it.height
  })
  return { columns, size, width, lineHeight, pages }
}

// * The first layout that fits on one picture, else the first that fits on two; the smallest
// * layout takes as many pictures as it needs, so no song is ever left out.
export function planSheet(items, measure) {
  const plans = LAYOUTS.map(l => pack(items, l, measure))
  return plans.find(p => p.pages.length === 1) || plans.slice(3).find(p => p.pages.length <= 2) || plans[plans.length - 1]
}
