// * Finds venues that still have no map position, so the app can look them up quietly in
// * the background (same OpenStreetMap lookup as when a show is saved, one request per
// * second, venue name and place only). A venue that could not be found is remembered on
// * this device and tried again after a week, so the app never hammers the service.
import { validCoordinates, venueLocations } from './venueCoordinates.js'

export const RETRY_AFTER_MS = 7 * 24 * 3600 * 1000
const KEY = scope => `settracker.geo.failed.v1:${scope || 'guest'}`

export function readFailed(storage, scope) {
  try {
    const raw = JSON.parse(storage?.getItem(KEY(scope)) || '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(Object.entries(raw).filter(([k, v]) => k !== '__proto__' && Number.isFinite(v)))
  } catch { return {} }
}
export function writeFailed(storage, scope, failed) {
  try { storage?.setItem(KEY(scope), JSON.stringify(failed)) } catch { /* private mode: just try again next time */ }
}
export function clearFailed(storage, scope) { try { storage?.removeItem(KEY(scope)) } catch { /* nothing to clear */ } }

// * Venues of your shows (and saved want-to-visit venues) without a valid position and not
// * tried within the last week. Online shows and venues without a place are skipped.
export function venuesNeedingPosition(concerts, savedVenues, venueInfo, failed, now, { limit = 40 } = {}) {
  const info = venueInfo && typeof venueInfo === 'object' ? venueInfo : {}
  return venueLocations(Array.isArray(concerts) ? concerts : [], Array.isArray(savedVenues) ? savedVenues : [])
    .filter(v => !validCoordinates(info[v.name]?.lat, info[v.name]?.lng))
    .filter(v => !(failed && now - (failed[v.name] || 0) < RETRY_AFTER_MS))
    .filter(v => v.city || v.country)
    .slice(0, limit)
}
