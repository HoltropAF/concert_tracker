// * Date windows for seasonal touches. Only snow is approved for now; add another
// * entry to SEASONS (and a feature that reads it) when the user asks for more.
// * Windows are inclusive, use the device's local calendar date, and may wrap the
// * new year (Dec 1 – Jan 6).

export const SEASONS = [
  { id: 'snow', feature: 'snow', start: { month: 12, day: 1 }, end: { month: 1, day: 6 } },
]

const key = (month, day) => month * 100 + day

export function inWindow(date, window) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return false
  const today = key(date.getMonth() + 1, date.getDate())
  const start = key(window.start.month, window.start.day)
  const end = key(window.end.month, window.end.day)
  return start <= end ? today >= start && today <= end : today >= start || today <= end
}

export function activeSeasons(date = new Date()) {
  return SEASONS.filter(season => inWindow(date, season))
}

export const isSeasonActive = (id, date = new Date()) => activeSeasons(date).some(season => season.id === id)
export const snowSeasonActive = (date = new Date()) => isSeasonActive('snow', date)
