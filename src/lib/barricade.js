// * Barricade used to be addable as your own tag as well as a ticket add-on. They are
// * one thing: a tag with that name is read as the add-on, so nothing shows it twice.
export const isBarricade = value => String(value || '').trim().toLowerCase() === 'barricade'

export function mergeBarricade(concert) {
  const tags = concert.tags
  const picks = concert.cardIcons
  const tagged = Array.isArray(tags) && tags.some(isBarricade)
  const picked = Array.isArray(picks) && picks.some(key => key.startsWith('tag:') && isBarricade(key.slice(4)))
  if (!tagged && !picked) return concert
  const addons = concert.ticketAddons || []
  return {
    ...concert,
    ...(tagged && { tags: tags.filter(tag => !isBarricade(tag)), ticketAddons: addons.some(isBarricade) ? addons : [...addons, 'Barricade'] }),
    ...(picked && { cardIcons: [...new Set(picks.map(key => key.startsWith('tag:') && isBarricade(key.slice(4)) ? 'addon:Barricade' : key))] }),
  }
}
