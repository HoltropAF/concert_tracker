import test from 'node:test'
import assert from 'node:assert/strict'
import { nightTracks, createNightPlaylist, playlistError, updateNightPlaylist, savedPlaylist } from './nightPlaylist.js'
import { starOf, isStar, toggleStar } from './songOfNight.js'

const id = n => 'A'.repeat(20) + n
const performers = [
  { name: 'Support', role: 'support', songs: [{ name: 'S1', spotifyId: id(1) }] },
  { name: 'Main', role: 'headliner', songs: [{ name: 'M1', spotifyId: id(2) }, { type: 'section', label: 'Encore' }, { name: 'Unlinked' }, 'Typed only', { name: 'Medley', type: 'medley', parts: [{ name: 'P1', spotifyId: id(3) }, { name: 'P2' }] }, { name: 'Bad', spotifyId: '../x' }] },
]

test('tracks follow the night, support first; unlinked songs are listed', () => {
  const all = nightTracks(performers)
  assert.deepEqual(all.uris, [1, 2, 3].map(n => `spotify:track:${id(n)}`))
  assert.deepEqual(all.missing.map(m => m.name), ['Unlinked', 'Typed only', 'P2', 'Bad'])
  assert.equal(nightTracks(performers, { includeSupport: false }).uris.length, 2)
  assert.deepEqual(nightTracks(null), { uris: [], missing: [] })
})

const reply = (ok, body = {}, status = ok ? 200 : 403) => ({ ok, status, json: async () => body })

test('a private playlist is created on /me/playlists and filled 100 at a time', async () => {
  const calls = []
  const fetchImpl = async (url, options) => { calls.push([url, JSON.parse(options.body)]); return reply(true, { id: 'pl', external_urls: { spotify: 'https://open.spotify.com/playlist/pl' } }) }
  const uris = Array.from({ length: 205 }, (_, i) => `spotify:track:${id(i)}`)
  const out = await createNightPlaylist({ token: 't', name: 'Night', uris, fetchImpl })
  assert.equal(out.added, 205)
  assert.equal(calls[0][0], 'https://api.spotify.com/v1/me/playlists'); assert.equal(calls[0][1].public, false)
  assert.deepEqual(calls.slice(1).map(c => [c[0].endsWith('/playlists/pl/items'), c[1].uris.length]), [[true, 100], [true, 100], [true, 5]])
})

test('refusals become plain messages and a half-filled playlist says so', async () => {
  await assert.rejects(createNightPlaylist({ token: 't', name: 'n', uris: ['x'], fetchImpl: async () => reply(false) }), /developer app/)
  let n = 0
  await assert.rejects(createNightPlaylist({ token: 't', name: 'n', uris: ['x'], fetchImpl: async () => (n++ ? reply(false, {}, 429) : reply(true, { id: 'p' })) }), e => e.partial === true && /0 of 1/.test(e.message))
  await assert.rejects(createNightPlaylist({ token: 't', name: 'n', uris: [], fetchImpl: async () => reply(true) }), /linked/)
  assert.match(playlistError(401), /Connect again/); assert.match(playlistError(500), /later/)
})

test('one song of the night: tap to set, tap again to clear, junk reads as none', () => {
  const a = toggleStar({}, '', 'Song')
  assert.deepEqual(a, { name: 'Song', performer: '', note: '' })
  assert.equal(toggleStar({ songOfTheNight: a }, '', 'Song'), null)
  assert.equal(toggleStar({ songOfTheNight: a }, 'Support', 'Song').performer, 'Support')
  assert.equal(isStar(starOf({ songOfTheNight: a }), undefined, 'Song'), true)
  for (const junk of [null, 'x', {}, { name: 5 }]) assert.equal(starOf({ songOfTheNight: junk }), null)
})

test('updating replaces the songs of the same playlist and never creates one', async () => {
  const calls = []
  const ok = async (url, init) => { calls.push([init.method, url.replace('https://api.spotify.com/v1', ''), JSON.parse(init.body).uris.length]); return { ok: true, status: 200 } }
  const uris = Array.from({ length: 150 }, (_, i) => 'spotify:track:' + i)
  assert.deepEqual(await updateNightPlaylist({ token: 't', id: 'abc', uris, fetchImpl: ok }), { added: 150 })
  assert.deepEqual(calls, [['PUT', '/playlists/abc/items', 100], ['POST', '/playlists/abc/items', 50]])
  await assert.rejects(updateNightPlaylist({ token: 't', id: 'abc', uris, fetchImpl: async () => ({ ok: false, status: 404 }) }), e => e.gone === true)
  await assert.rejects(updateNightPlaylist({ token: 't', id: 'abc', uris, fetchImpl: async () => ({ ok: false, status: 403 }) }), e => !e.gone)
})

test('the saved playlist is read defensively and always points at Spotify', () => {
  assert.equal(savedPlaylist({}), null)
  assert.equal(savedPlaylist({ spotifyPlaylist: { id: '../x' } }), null)
  assert.deepEqual(savedPlaylist({ spotifyPlaylist: { id: 'ab12', url: 'https://evil.example' } }), { id: 'ab12', url: 'https://open.spotify.com/playlist/ab12' })
})
