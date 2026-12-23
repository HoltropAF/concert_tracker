import { isSectionRow, performanceSongs } from './setlistRows.js'
import { EMOJI_LINES, KEY_LINES } from './iconLines.js'

// * The little icons on a show card. FENCE is the barricade, drawn by the app.
export const DEFAULT_ICONS = {
  'tag:Cried': '💧',
  'addon:Barricade': 'FENCE', 'addon:VIP': '👑', 'addon:Soundcheck': '🔊', 'addon:Hi-touch': '✋', 'addon:Send-off': '👋', 'addon:Early entry': '🏃',
  surprise: '🎲', debut: '🆕', online: '📺', abroad: '✈️', festival: '🎪', saleSoon: '⏳', saleOpen: '🎫',
}
export const ICON_CHOICES = ['💧', 'FENCE', '💜', '🔥', '🎂', '🤩', '✨', '🎲', '🆕', '👑', '🔊', '🙏', '👋', '🏃', '📺', '✈️', '🎪', '🏕️', '📸', '🎁', '🌧️', '🫶', '🔔', '🎫', '✋', '⏳']
export const AUTO_ICONS = [
  ['surprise', 'Surprise song', 'A song in the setlist is marked surprise'],
  ['debut', 'Live debut', 'A song note says debut'],
  ['online', 'Online', 'Watched online'],
  ['abroad', 'Abroad', 'Not in your home country'],
  ['festival', 'Festival', 'It was a festival'],
  ['saleSoon', 'Sale coming', 'Want to go, sale not started'],
  ['saleOpen', 'Sale started', 'Want to go, tickets on sale'],
]
export const MAX_ICONS = 2

// * Add-ons you named yourself are matched without capitals, spaces or hyphens.
export const sameName = name => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const NAMED = {
  barricade: 'FENCE', vip: '👑', soundcheck: '🔊', hitouch: '✋', sendoff: '👋', hibye: '👋',
  earlyentry: '🏃', earlyaccess: '🏃', numberedentry: '🎫', gift: '🎁', splashzone: '💦', splashon: '💦',
}
export const STANDARD_ADDONS = ['Barricade', 'VIP', 'Soundcheck', 'Hi-touch', 'Send-off', 'Early entry', 'Splash zone']

// * Cried is a standard tag, also for a tag list saved without it.
export function tagList(settings = {}) {
  const list = settings.showTags || []
  return list.some(tag => sameName(tag) === 'cried') ? list : ['Cried', ...list]
}

// * An empty string means "no icon" and is only there if you chose it. Anything else
// * without its own picture gets a sparkle.
export function iconFor(key, chosen = {}) {
  if (chosen[key] !== undefined && chosen[key] !== null) return chosen[key]
  if (DEFAULT_ICONS[key]) return DEFAULT_ICONS[key]
  if (key.startsWith('addon:')) return NAMED[sameName(key.slice(6))] || '✨'
  return key.startsWith('tag:') ? '✨' : ''
}

// * The line drawing for an icon in the theme style; nothing in the colourful style.
export function lineFor(key, icon, settings = {}) {
  if (settings.iconStyle !== 'theme') return undefined
  return (icon === DEFAULT_ICONS[key] && KEY_LINES[key]) || EMOJI_LINES[icon]
}

const setlistsOf = show => [show.setlist, ...(show.acts || []).map(act => act?.setlist)].filter(Array.isArray)
const isSurprise = row => !!row && typeof row !== 'string' && (row.sectionCategory === 'surprise'
  || (!row.sectionCategory && /\b(surprise|secret)\b/i.test((isSectionRow(row) ? row.label : row.sectionLabel) || '')))
const plain = text => (text || '').trim().toLowerCase()

// * Barricade is always a standard choice, also for an add-on list saved without it.
export function addonList(settings = {}) {
  const list = settings.ticketAddons || ['Barricade', 'VIP', 'Soundcheck', 'Hi-touch', 'Send-off', 'Early entry']
  return list.some(addon => plain(addon) === 'barricade') ? list : ['Barricade', ...list]
}

// * VIP is a standard ticket type as well, also for a list saved without it.
export function typeList(settings = {}) {
  const list = settings.ticketTypes || ['GA', 'GC', 'Seated']
  return list.some(type => plain(type) === 'vip') ? list : [...list, 'VIP']
}

// * A list of choices plus whatever this show already has that is not on it.
export const withOwn = (list, own = []) => [...new Set([...list, ...own.filter(Boolean)])]

export function allIcons(show, settings = {}, now = Date.now()) {
  const found = []
  const add = (key, label) => {
    const icon = iconFor(key, settings.tagIcons)
    const line = lineFor(key, icon, settings)
    if (icon) found.push({ key, label, icon, ...(line && { line }) })
  }
  const sale = show.wishlist && show.ticketSaleAt ? new Date(show.ticketSaleAt).getTime() : NaN
  if (Number.isFinite(sale)) add(sale <= now ? 'saleOpen' : 'saleSoon', sale <= now ? 'Ticket sale started' : 'Ticket sale coming')
  for (const tag of show.tags || []) add('tag:' + tag, tag)
  for (const addon of show.ticketAddons || []) add('addon:' + (plain(addon) === 'barricade' ? 'Barricade' : plain(addon) === 'vip' ? 'VIP' : addon), addon)
  if (plain(show.ticketType) === 'vip' && !found.some(item => item.key === 'addon:VIP')) add('addon:VIP', 'VIP')
  const songs = setlistsOf(show).flatMap(list => performanceSongs(list))
  if (songs.some(song => song?.varies) || setlistsOf(show).some(list => list.some(isSurprise))) add('surprise', 'Surprise song')
  if (songs.some(song => /debut/i.test(song?.info || ''))) add('debut', 'Live debut')
  const online = show.attendanceMode === 'online'
  if (online) add('online', 'Online')
  const home = plain(settings.defaultCountry)
  if (!online && home && plain(show.country) && plain(show.country) !== home) add('abroad', 'Abroad')
  if (show.type === 'festival') add('festival', 'Festival')
  return found
}

// * What the card shows: your pick for this show, or else the first two.
export function showIcons(show, settings = {}, now = Date.now()) {
  const all = allIcons(show, settings, now)
  const sale = key => key === 'saleOpen' ? 'saleSoon' : key
  const picks = Array.isArray(show.cardIcons) ? show.cardIcons.map(sale) : null
  const picked = picks ? all.filter(item => picks.includes(sale(item.key))) : all
  return picked.slice(0, MAX_ICONS)
}
