// * "Make a Spotify playlist of this night": the songs in the order they were played, and the
// * ones that are not linked to Spotify listed separately. The playlist is private and only made
// * when you confirm. A night has one playlist: its id is kept on the show, and "Update" replaces
// * the songs in it. Uses the current endpoints (POST /me/playlists, /playlists/{id}/items).
import { isSectionRow } from './setlistRows.js'

export function nightTracks(performers, { includeSupport = true } = {}) {
  const uris = [], missing = []
  for (const p of Array.isArray(performers) ? performers : []) {
    if (!includeSupport && p.role !== 'headliner') continue
    for (const row of p.songs || []) {
      if (isSectionRow(row)) continue
      const song = typeof row === 'string' ? { name: row } : row
      const parts = song.type === 'medley' && song.parts?.length ? song.parts.map(x => typeof x === 'string' ? { name: x } : x) : [song]
      for (const part of parts) {
        if (/^[A-Za-z0-9]{10,40}$/.test(part.spotifyId || '')) uris.push(`spotify:track:${part.spotifyId}`)
        else if (part.name) missing.push({ name: part.name, performer: p.name })
      }
    }
  }
  return { uris, missing }
}

const API = 'https://api.spotify.com/v1'
export function playlistError(status) {
  if (status === 401) return 'Spotify signed you out. Connect again in Settings > Links.'
  if (status === 403) return 'Spotify refused. In your Spotify developer app, the account you use must be added as a user, and the app owner needs Premium.'
  if (status === 429) return 'Spotify is busy. Try again in a minute.'
  return 'Spotify could not make the playlist. Try again later.'
}

// * Creates a private playlist and adds the songs, 100 at a time. Returns { url, added } or
// * throws an Error with a plain message; `partial` is set when the playlist exists but not all songs went in.
export async function createNightPlaylist({ token, name, description = '', uris, fetchImpl = fetch }) {
  if (!uris?.length) throw new Error('No songs are linked to Spotify yet.')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const created = await fetchImpl(`${API}/me/playlists`, { method: 'POST', headers, body: JSON.stringify({ name: name.slice(0, 100), description: description.slice(0, 300), public: false }) })
  if (!created.ok) throw new Error(playlistError(created.status))
  const playlist = await created.json()
  const url = playlist.external_urls?.spotify || ''
  const id = playlist.id
  let added = 0
  for (let i = 0; i < uris.length; i += 100) {
    const batch = uris.slice(i, i + 100)
    const res = await fetchImpl(`${API}/playlists/${playlist.id}/items`, { method: 'POST', headers, body: JSON.stringify({ uris: batch }) })
    if (!res.ok) throw Object.assign(new Error(`The playlist was made, but only ${added} of ${uris.length} songs went in. ${playlistError(res.status)}`), { partial: true, url, id })
    added += batch.length
  }
  return { id, url, added }
}

// * The playlist already made for a show, read defensively.
export function savedPlaylist(concert) {
  const p = concert?.spotifyPlaylist
  if (!p || !/^[A-Za-z0-9]{1,64}$/.test(p.id || '')) return null
  return { id: p.id, url: `https://open.spotify.com/playlist/${p.id}` }
}

// * Replaces the songs of the night's playlist. Never creates one: `gone` means Spotify no longer
// * has it.
export async function updateNightPlaylist({ token, id, uris, fetchImpl = fetch }) {
  if (!uris?.length) throw new Error('No songs are linked to Spotify yet.')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  let added = 0
  for (let i = 0; i < uris.length; i += 100) {
    const batch = uris.slice(i, i + 100)
    const res = await fetchImpl(`${API}/playlists/${id}/items`, { method: i ? 'POST' : 'PUT', headers, body: JSON.stringify({ uris: batch }) })
    if (!res.ok) {
      if (!i && res.status === 404) throw Object.assign(new Error('Spotify no longer has that playlist.'), { gone: true })
      throw new Error(added ? `Only ${added} of ${uris.length} songs went in. ${playlistError(res.status)}` : playlistError(res.status))
    }
    added += batch.length
  }
  return { added }
}
