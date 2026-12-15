// * "Distance covered between your shows": the straight-line (great-circle) distance
// * from each attended show's venue to the next one, in date order. It uses only
// * venue positions that are already saved in the app; nothing is looked up and no
// * home address is involved.
import { attendedShows } from './milestones.js'
import { validCoordinates } from './venueCoordinates.js'

export function haversineKm(a, b) {
  const rad = d => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function travelSummary(concerts, venueInfo = {}, { today } = {}) {
  const shows = attendedShows(concerts, today)
    .filter(c => c.attendanceMode !== 'online')
    .sort((a, b) => a.date.localeCompare(b.date))
  let km = 0, hops = 0, missing = 0, previous = null, farthest = 0
  for (const c of shows) {
    const info = (venueInfo && venueInfo[c.venue]) || null
    const lat = Number(info?.lat), lng = Number(info?.lng)
    if (!info || !validCoordinates(lat, lng)) { missing += 1; continue }
    const here = { lat, lng, venue: c.venue }
    if (previous && previous.venue !== here.venue) {
      const d = haversineKm(previous, here)
      km += d; hops += 1; farthest = Math.max(farthest, d)
    }
    previous = here
  }
  return { km: Math.round(km), hops, missing, counted: shows.length - missing, farthest: Math.round(farthest) }
}
