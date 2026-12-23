import { isBarricade } from './barricade.js'
import { iconFor } from './showIcons.js'

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// * Every tag you have: your list, plus tags that only live on shows.
export function usedTags(concerts, list = []) {
  return [...new Set([...list, ...concerts.flatMap(concert => concert.tags || [])])].filter(tag => tag && !isBarricade(tag))
}

export const showsWithAny = (concerts, from) => concerts.filter(concert => (concert.tags || []).some(tag => from.includes(tag)))

// * The name the merged tag really gets. Cried is built in, so picking it keeps its name,
// * and typing a tag you already have joins that one instead of making a second spelling.
export function mergedName(typed, from, tags) {
  if (from.includes('Cried')) return 'Cried'
  const name = typed.trim()
  if (!name || isBarricade(name)) return ''
  if (same(name, 'Cried')) return 'Cried'
  return tags.find(tag => !from.includes(tag) && same(tag, name)) || name
}

export function mergeInShow(concert, from, to) {
  const old = new Set(from.map(tag => 'tag:' + tag))
  const tags = concert.tags || []
  const picks = Array.isArray(concert.cardIcons) ? concert.cardIcons : null
  const tagged = tags.some(tag => tag !== to && from.includes(tag))
  const picked = !!picks && picks.some(key => key !== 'tag:' + to && old.has(key))
  if (!tagged && !picked) return concert
  return {
    ...concert,
    ...(tagged && { tags: [...new Set(tags.map(tag => from.includes(tag) ? to : tag))] }),
    ...(picked && { cardIcons: [...new Set(picks.map(key => old.has(key) ? 'tag:' + to : key))] }),
  }
}

export function mergeInSettings(list, chosen = {}, from, to, icon = iconFor('tag:' + to, chosen)) {
  const tagIcons = { ...chosen }
  for (const tag of from) delete tagIcons['tag:' + tag]
  tagIcons['tag:' + to] = icon
  const at = list.findIndex(tag => from.includes(tag) || tag === to)
  const showTags = list.filter(tag => !from.includes(tag) && tag !== to)
  showTags.splice(at < 0 ? showTags.length : at, 0, to)
  return { showTags, tagIcons }
}
