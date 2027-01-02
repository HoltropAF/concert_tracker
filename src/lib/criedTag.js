// Add only: removing a specific memory must not erase a manually chosen tag.
export function withCriedTag(concert) {
  const lists = [concert.setlist, ...Object.values(concert.supportSetlists || {})]
  const cried = concert.criedSong || lists.some(rows => Array.isArray(rows) && rows.some(row => row?.cried === true))
  if (!cried || concert.tags?.includes('Cried')) return concert
  return { ...concert, tags: [...(concert.tags || []), 'Cried'] }
}

// * The parts of a setlist that aren't songs (encore, ment, VCR…): you can cry at those too.
// * Repeats are numbered, so "Ment 2" is told apart from the first one.
export function setlistMoments(rows) {
  const seen = {}
  return (Array.isArray(rows) ? rows : []).flatMap(row => {
    const label = row?.type === 'section' && row.label !== '__SECTION_END__' ? String(row.label || '').trim() : ''
    if (!label) return []
    seen[label] = (seen[label] || 0) + 1
    return [seen[label] > 1 ? `${label} ${seen[label]}` : label]
  })
}
