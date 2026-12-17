// * One song of the night per show: a star and a short note, kept inside the show's own record.
export function starOf(concert) {
  const s = concert?.songOfTheNight
  return s && typeof s === 'object' && typeof s.name === 'string' && s.name
    ? { name: s.name, performer: typeof s.performer === 'string' ? s.performer : '', note: typeof s.note === 'string' ? s.note.slice(0, 200) : '' }
    : null
}
export const isStar = (star, performer, name) => !!star && star.name === name && star.performer === (performer || '')
// * Tapping the star again removes it; another song takes it over with an empty note.
export function toggleStar(concert, performer, name) {
  return isStar(starOf(concert), performer, name) ? null : { name, performer: performer || '', note: '' }
}
