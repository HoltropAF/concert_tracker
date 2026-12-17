// * Splits the setlists of one night into chapters for the timeline: each support act, the
// * headliner's show, a moment at a spot in the venue, back on stage, and the encore. Rows are
// * never changed or dropped; `offset` is how many songs of that act came in earlier chapters.
import { isSectionRow } from './setlistRows.js'

const isEncore = label => typeof label === 'string' && /encore|toegift/i.test(label)
const SECTION_END = '__SECTION_END__'

function split(rows) {
  const parts = []
  let kind = 'show', current = []
  const close = next => { if (current.length) parts.push({ kind, rows: current }); current = []; kind = next }
  for (const row of rows) {
    const section = isSectionRow(row)
    const label = section ? row.label : typeof row === 'object' ? row?.sectionLabel : null
    if (label === SECTION_END) { current.push(row); if (kind === 'moment') close('back'); continue }
    if (isEncore(label) && kind !== 'encore') close('encore')
    else if (section && row.sectionCategory === 'location' && kind !== 'moment') close('moment')
    current.push(row)
  }
  close(kind)
  return parts
}

export function nightChapters(performers, { splitParts = true } = {}) {
  const chapters = []
  for (const p of Array.isArray(performers) ? performers : []) {
    const rows = Array.isArray(p.songs) ? p.songs : []
    const parts = splitParts && p.role === 'headliner' ? split(rows) : [{ kind: 'show', rows }]
    if (!parts.length) parts.push({ kind: 'show', rows: [] })
    let offset = 0
    parts.forEach((part, i) => {
      chapters.push({
        key: `${p.key}-${i}`, performer: p, first: i === 0, rows: part.rows, offset,
        kind: p.role === 'headliner' ? part.kind : 'opening',
      })
      offset += part.rows.filter(r => !isSectionRow(r)).length
    })
  }
  return chapters
}
