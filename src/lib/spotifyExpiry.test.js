import test from 'node:test'
import assert from 'node:assert/strict'
import { getValidSpotifyToken } from './spotify.js'

const settings = { spotifyClientId: 'c', spotifyAccessToken: 'old', spotifyRefreshToken: 'r', spotifyTokenExpiry: 1 }

async function refresh(status, body) {
  const original = globalThis.fetch
  globalThis.fetch = async () => ({ ok: false, status, json: async () => body })
  const saved = []
  try {
    await assert.rejects(getValidSpotifyToken(settings, async next => saved.push(next)))
  } finally { globalThis.fetch = original }
  return saved
}

test('an expired login is remembered so the app can ask to reconnect', async () => {
  const [next] = await refresh(400, { error: 'invalid_grant' })
  assert.equal(next.spotifyExpired, true)
  assert.equal(next.spotifyRefreshToken, '')
  assert.equal(next.spotifyClientId, 'c')
})

test('a passing Spotify fault keeps the login', async () => {
  assert.deepEqual(await refresh(503, {}), [])
})
