// * Festival editions, buddies, stats, the per-festival extras and the share card text.
// * Everything is derived from the shows you already log. The only new data is a small
// * "festival extras" object in the settings (stage, time and a note per act, a sentence
// * per day, camped and muddy tags). It is read defensively: an older or damaged value
// * reads as empty and never throws.
import { attendedShows } from './milestones.js'

export const EXTRAS_KEY = 'festivalExtras'
// * Tags a festival can carry: how it felt. Camped and Muddy also feed two badges.
export const FESTIVAL_TAGS = [['camped', 'Camped'], ['mud', 'Muddy'], ['rain', 'Rain'], ['heat', 'Heatwave'], ['sunny', 'Sunny'], ['cold', 'Cold'], ['windy', 'Windy']]
const TAG_IDS = FESTIVAL_TAGS.map(t => t[0])
// * Three wristband colour families to choose from (Festivals page); each is soft and belongs together,
// * and dark text reads on every colour.
export const BAND_PALETTES = {
  sunset: { label: 'Sunset', colours: ['#dd9079', '#e2a878', '#d9bd85', '#d98f94', '#c99aa8', '#e0b193'] },
  dusk: { label: 'Dusk', colours: ['#a99bd0', '#c29bbf', '#96a6cc', '#b9a3c9', '#d0a2ad', '#9db3c4'] },
  meadow: { label: 'Meadow', colours: ['#8fb3a4', '#a9b98a', '#c9bd84', '#86aeb3', '#b3b59a', '#9cbf9b'] },
}
export const BAND_TEXT = '#15101a'
export const paletteId = v => Object.hasOwn(BAND_PALETTES, v) ? v : 'sunset'

const key = v => String(v == null ? '' : v).trim().toLowerCase()
const list = v => Array.isArray(v) ? v : []
const unsafe = new Set(['__proto__', 'constructor', 'prototype'])
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)

// * "Lowlands 2023" and "Lowlands" are the same festival: a trailing year is not part of the name.
export const festivalName = v => { const s = String(v == null ? '' : v).trim(); const b = s.replace(/[\s,\-–(]*\b(?:19|20)\d{2}\)?$/, '').trim(); return b || s }

const yearOf = c => Number(String(c?.date || '').slice(0, 4)) || 0
const dayNumber = iso => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : null
}

// * 18-20 Aug is 3 days. A missing or earlier end date is 1 day; more than 14 is ignored.
export function festivalDayCount(c) {
  const start = dayNumber(c?.date), end = dayNumber(c?.endDate)
  if (start == null || end == null || end < start || end - start >= 14) return 1
  return end - start + 1
}

const actDay = a => { const d = Number(a?.day); return Number.isInteger(d) && d >= 1 ? d : 1 }
const namedActs = c => list(c?.acts).filter(a => a && typeof a.name === 'string' && a.name.trim())

export const bandColour = (c, palette) => { const list = BAND_PALETTES[paletteId(palette)].colours; return list[(yearOf(c) || 0) % list.length] }

export function longestRun(numbers) {
  const sorted = [...new Set(numbers.filter(Number.isInteger))].sort((a, b) => a - b)
  let best = 0, run = 0
  sorted.forEach((n, i) => { run = i > 0 && n === sorted[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run) })
  return best
}

// * Attended festivals grouped by name (case and spacing ignored), newest group first and
// * the editions of each group newest first.
export function festivalGroups(concerts, { today }) {
  const groups = new Map()
  for (const c of attendedShows(concerts, today)) {
    if (c.type !== 'festival' || !key(c.artist)) continue
    const k = key(festivalName(c.artist))
    const g = groups.get(k) || { key: k, name: festivalName(c.artist), editions: [] }
    g.editions.push(c)
    groups.set(k, g)
  }
  const out = [...groups.values()]
  for (const g of out) {
    g.editions.sort((a, b) => b.date.localeCompare(a.date))
    g.name = festivalName(g.editions[0].artist)
    g.latest = g.editions[0]
    g.streak = longestRun(g.editions.map(yearOf))
  }
  return out.sort((a, b) => b.latest.date.localeCompare(a.latest.date))
}

// ---- extras (stage / time / note per act, a sentence per day, tags) ----
const clip = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''
const validTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''
export const actKey = a => `${actDay(a)}|${key(a?.name)}`

function cleanEntry(raw) {
  const out = { acts: {}, memories: {}, tags: {}, photos: {} }
  if (!isObject(raw)) return out
  if (isObject(raw.acts)) {
    for (const [k, v] of Object.entries(raw.acts)) {
      if (unsafe.has(k) || !isObject(v)) continue
      const d = { stage: clip(v.stage, 40), time: validTime(v.time), note: clip(v.note, 140) }
      if (d.stage || d.time || d.note) out.acts[k] = d
    }
  }
  if (isObject(raw.memories)) {
    for (const [k, v] of Object.entries(raw.memories)) {
      if (!/^\d{1,2}$/.test(k)) continue
      const t = clip(v, 200)
      if (t) out.memories[k] = t
    }
  }
  // * One picture per day, kept as its storage path.
  if (isObject(raw.photos)) {
    for (const [k, v] of Object.entries(raw.photos)) if (/^\d{1,2}$/.test(k) && typeof v === 'string' && v.length <= 300) out.photos[k] = v
  }
  // * Which day's picture stands for the edition on its General tab.
  if (Number.isInteger(raw.cover) && out.photos[raw.cover]) out.cover = raw.cover
  if (isObject(raw.tags)) {
    for (const id of TAG_IDS) if (raw.tags[id] === true) out.tags[id] = true
  }
  return out
}

const isEmpty = e => !Object.keys(e.acts).length && !Object.keys(e.memories).length && !Object.keys(e.tags).length && !Object.keys(e.photos).length

// * The whole extras object, cleaned. Anything that is not the expected shape is dropped.
export function readExtras(raw) {
  const out = {}
  if (!isObject(raw)) return out
  for (const [id, entry] of Object.entries(raw)) {
    if (unsafe.has(id)) continue
    const e = cleanEntry(entry)
    if (!isEmpty(e)) out[id] = e
  }
  return out
}

export const entryFor = (extras, id) => cleanEntry(isObject(extras) ? extras[id] : null)

function change(raw, id, fn) {
  const all = readExtras(raw)
  const entry = cleanEntry(all[id])
  fn(entry)
  const next = { ...all }
  if (isEmpty(cleanEntry(entry))) delete next[id]
  else next[id] = cleanEntry(entry)
  return next
}

export const setActDetail = (raw, id, aKey, patch) => change(raw, id, e => { e.acts[aKey] = { ...(e.acts[aKey] || {}), ...patch } })
export const setMemory = (raw, id, day, text) => change(raw, id, e => { e.memories[String(day)] = text })
export const setTag = (raw, id, tag, on) => change(raw, id, e => { if (TAG_IDS.includes(tag)) e.tags[tag] = on === true })

// * Drops extras of shows that no longer exist (deleted, or after a restore into an empty library).
export function pruneExtras(raw, concerts) {
  const ids = new Set(list(concerts).map(c => c?.id).filter(v => v != null).map(String))
  return Object.fromEntries(Object.entries(readExtras(raw)).filter(([id]) => ids.has(id)))
}

// ---- one edition ----
export function artistsSeenBefore(concerts, edition, { today }) {
  const names = new Set()
  for (const c of attendedShows(concerts, today)) {
    if (c.id === edition.id || c.date >= edition.date) continue
    if (c.type === 'festival') namedActs(c).forEach(a => names.add(key(a.name)))
    else names.add(key(c.artist))
  }
  return names
}

const avg = nums => nums.length ? Math.round(nums.reduce((s, n) => s + n, 0) / nums.length * 10) / 10 : null
const ratingOf = a => Number(a?.rating) > 0 ? Number(a.rating) : 0

export function editionStats(edition, extras, { seenBefore = new Set() } = {}) {
  const acts = namedActs(edition)
  const entry = entryFor(extras, edition.id)
  const days = festivalDayCount(edition)
  const perDay = []
  for (let d = 1; d <= days; d++) {
    const dayActs = acts.filter(a => actDay(a) === d || (actDay(a) > days && d === days))
    const rated = dayActs.map(ratingOf).filter(Boolean)
    perDay.push({ day: d, acts: dayActs, count: dayActs.length, avg: avg(rated), memory: entry.memories[String(d)] || '' })
  }
  const stageCounts = new Map()
  for (const a of acts) {
    const s = entry.acts[actKey(a)]?.stage
    if (s) stageCounts.set(s, (stageCounts.get(s) || 0) + 1)
  }
  const topStage = [...stageCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  const rated = perDay.filter(d => d.avg != null)
  const best = rated.sort((a, b) => b.avg - a.avg || b.count - a.count || a.day - b.day)[0]
  return {
    id: edition.id, year: yearOf(edition), days, acts: acts.length,
    favourites: acts.filter(a => a.highlight).length,
    avgRating: avg(acts.map(ratingOf).filter(Boolean)),
    discoveries: acts.filter(a => !seenBefore.has(key(a.name))).length,
    topStage: topStage ? { name: topStage[0], count: topStage[1] } : null,
    bestDay: best ? best.day : null,
    perDay, biggestDay: Math.max(0, ...perDay.map(d => d.count)),
  }
}

// * Every edition side by side, oldest first.
export function compareEditions(group, extras, concerts, { today }) {
  return [...group.editions].reverse().map(e => editionStats(e, extras, { seenBefore: artistsSeenBefore(concerts, e, { today }) }))
}

// * Friends tagged on any edition of this festival.
export function festivalBuddies(group) {
  const map = new Map()
  for (const e of group.editions) {
    for (const f of new Set(list(e.friends).map(v => String(v || '').trim()).filter(Boolean))) {
      const k = key(f)
      const b = map.get(k) || { name: f, years: [], editions: 0, actsTogether: 0 }
      b.years.push(yearOf(e)); b.editions++; b.actsTogether += namedActs(e).length
      map.set(k, b)
    }
  }
  return [...map.values()].map(b => ({ ...b, years: b.years.sort((x, y) => x - y), streak: longestRun(b.years) }))
    .sort((a, b) => b.editions - a.editions || a.name.localeCompare(b.name))
}

// * The five acts for the share card: favourites first, then the best rated, then the order entered.
export function topActs(edition, limit = 5) {
  return namedActs(edition).map((a, i) => ({ name: a.name.trim(), i, heart: a.highlight ? 1 : 0, r: ratingOf(a) }))
    .sort((a, b) => b.heart - a.heart || b.r - a.r || a.i - b.i).slice(0, limit).map(a => a.name)
}

export function shareCardContent(edition) {
  const days = festivalDayCount(edition), acts = namedActs(edition).length
  return {
    name: festivalName(edition.artist), year: yearOf(edition) || '',
    title: `My ${festivalName(edition.artist)} ${yearOf(edition) || ''}`.trim(),
    top: topActs(edition), footer: `${days} ${days === 1 ? 'day' : 'days'} · ${acts} ${acts === 1 ? 'act' : 'acts'} · settracker`,
  }
}

// * Numbers for the badges: derived from the shows plus the two tags.
export function festivalBadgeStats(concerts, extras, { today }) {
  const groups = festivalGroups(concerts, { today })
  const all = groups.flatMap(g => g.editions)
  const clean = readExtras(extras)
  return {
    festivalStreak: Math.max(0, ...groups.map(g => g.streak)),
    bigFestivalDay: Math.max(0, ...all.map(e => editionStats(e, clean).biggestDay)),
    camper: all.filter(e => clean[e.id]?.tags.camped).length,
    mudFestival: all.filter(e => clean[e.id]?.tags.mud).length,
  }
}

export function setCover(raw, id, day) {
  const extras = readExtras(raw)
  return readExtras({ ...extras, [id]: { ...entryFor(extras, id), cover: day } })
}

export function setDayPhoto(raw, id, day, path) {
  const extras = readExtras(raw)
  const entry = entryFor(extras, id)
  if (path) entry.photos[String(day)] = path
  else delete entry.photos[String(day)]
  return readExtras({ ...extras, [id]: entry })
}

// * Every day picture a settings object points at, so cleanup, offline copies and backups keep them.
// * Pass the show ids to leave out editions that no longer exist.
export function festivalPhotoPaths(settings, ids = null) {
  return Object.entries(readExtras(settings?.[EXTRAS_KEY]))
    .filter(([id]) => !ids || ids.has(id))
    .flatMap(([, entry]) => Object.values(entry.photos))
}
