// * Supabase Storage wrapper for the two kinds of user photo: one per concert and one
// * per artist. Both live in a single private `photos` bucket, namespaced by user id.
// *
// * Stored paths (concert paths are unique per upload) are persisted on the
// * concert as `photo`, or in settings for an artist:
// *   {userId}/{concertId}-{uuid}.jpg
// *   {userId}/artist-{slug}.jpg
// * Unique concert paths keep the previous image intact until the edit is saved.
// !
// ! The bucket is private, so a stored path is not directly usable as an <img src>.
// ! Always resolve it through getPhotoUrl().
import { supabase } from './supabase'

const MAX_DIM = 1280
const QUALITY = 0.82

// * Resize before upload: caps the long edge at 1280px at ~82% JPEG quality.
// * Uses Display P3 color space where available so wide-gamut iPhone photos
// * keep their saturation instead of being crushed into sRGB on the canvas.
export async function resizeImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Could not read image')
  const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  let ctx = null
  try { ctx = canvas.getContext('2d', { colorSpace: 'display-p3' }) } catch (e) { /* fall through */ }
  if (!ctx) ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()
  const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', QUALITY))
  if (!blob) throw new Error('Could not process image')
  return blob
}

// * Photos are stored at userId/concertId.jpg — each user owns their own folder.
// * Each upload uses a fresh path so removing an old photo cannot delete its replacement.
export async function uploadConcertPhoto(concertId, file) {
  if (!supabase) throw new Error('Not connected')
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Sign in to add photos')
  const blob = await resizeImage(file)
  const path = `${user.id}/${concertId}-${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('photos').upload(path, blob, {
    upsert: false,
    contentType: 'image/jpeg',
    cacheControl: '3600',
  })
  if (error) throw error
  urlCache.delete(path) // bust cache after replace
  return path
}

// * Seat maps stay PNG at their own size (up to the 1820px the prompt asks for): the labels
// * are small and JPEG would smear them. A file over the bucket's 5 MB limit becomes JPEG.
export async function uploadSeatMapImage(concertId, variant, file) {
  if (!supabase) throw new Error('Not connected')
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Sign in to add a seat map')
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Could not read image')
  const scale = Math.min(1, 1820 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const toBlob = (type, quality) => new Promise(res => canvas.toBlob(res, type, quality))
  let blob = await toBlob('image/png')
  if (blob && blob.size > 5 * 1024 * 1024) {
    // JPEG has no transparency, so a single see-through map can't fall back to it.
    if (variant === 'single') throw new Error('That image is too big to store.')
    blob = await toBlob('image/jpeg', 0.9)
  }
  if (!blob) throw new Error('Could not process image')
  const path = `${user.id}/${concertId}-seat-${variant}-${crypto.randomUUID()}.${blob.type === 'image/png' ? 'png' : 'jpg'}`
  const { error } = await supabase.storage.from('photos').upload(path, blob, { upsert: false, contentType: blob.type, cacheControl: '3600' })
  if (error) throw error
  return path
}

export async function deleteConcertPhoto(path) {
  if (!supabase || !path) return
  await supabase.storage.from('photos').remove([path])
  urlCache.delete(path)
  await removeOfflinePhotos([path]).catch(() => {})
}

// * Same idea as concert photos, but keyed by a slugified artist name so it's
// * one personal photo per artist rather than per show.
function slugifyArtist(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}
export async function uploadArtistPhoto(artistName, file) {
  if (!supabase) throw new Error('Not connected')
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Sign in to add photos')
  const blob = await resizeImage(file)
  const path = `${user.id}/artist-${slugifyArtist(artistName)}.jpg`
  const { error } = await supabase.storage.from('photos').upload(path, blob, {
    upsert: true,
    contentType: 'image/jpeg',
    cacheControl: '3600',
  })
  if (error) throw error
  urlCache.delete(path)
  await removeOfflinePhotos([path]).catch(() => {})
  return path
}

export async function deleteArtistPhoto(path) {
  if (!supabase || !path) return
  await supabase.storage.from('photos').remove([path])
  urlCache.delete(path)
  await removeOfflinePhotos([path]).catch(() => {})
}

// * Everything this user has in the bucket, with sizes. Used by Settings to report
// * storage use and to find files no longer referenced by any show or artist.
// * Paths are always "<user-id>/<file>", so one non-recursive list is the whole set.
export async function listUserPhotos() {
  if (!supabase) throw new Error('Sign in to access your photos')
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) throw authError || new Error('Sign in to access your photos')
  const files = []
  const PAGE = 100
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.storage.from('photos').list(user.id, { limit: PAGE, offset })
    if (error) throw error
    if (!data || data.length === 0) break
    files.push(...data.map(f => ({
      path: `${user.id}/${f.name}`,
      name: f.name,
      size: f.metadata?.size || 0,
    })))
    if (data.length < PAGE) break
  }
  return files
}

export async function downloadBackupPhoto(path) {
  if (!supabase) throw new Error('Sign in to back up photos')
  const data = navigator.onLine === false ? await readOfflinePhoto(path) : await downloadPhotoBlob(path).catch(() => readOfflinePhoto(path))
  if (!data) throw new Error('This photo has no offline copy.')
  return new Promise((resolve,reject)=>{
    const reader = new FileReader()
    reader.onload = ()=>resolve(reader.result)
    reader.onerror = ()=>reject(new Error('Could not read a backup photo'))
    reader.readAsDataURL(data)
  })
}

export const offlinePhotoCache = 'settracker-offline-photos'
const offlinePhotoKey = path => new URL('/offline-photo/' + encodeURIComponent(path), location.origin).href

export async function readOfflinePhoto(path) {
  if (!path || typeof caches === 'undefined') return null
  try {
    const account = JSON.parse(localStorage.getItem('settracker-offline-account'))
    if (!account?.id || !path.startsWith(account.id + '/')) return null
    const cache = await caches.open(offlinePhotoCache)
    return (await cache.match(offlinePhotoKey(path)))?.blob() || null
  } catch {
    return null
  }
}

async function downloadPhotoBlob(path) {
  const { data, error } = await supabase.storage.from('photos').download(path)
  if (error) throw error
  return data
}

export async function keepOfflinePhoto(path) {
  const data = await downloadPhotoBlob(path)
  const cache = await caches.open(offlinePhotoCache)
  await cache.put(offlinePhotoKey(path), new Response(data))
}

export async function removeOfflinePhotos(paths) {
  if (typeof caches === 'undefined') return
  const cache = await caches.open(offlinePhotoCache)
  await Promise.all(paths.map(path => cache.delete(offlinePhotoKey(path))))
}

export async function uploadBackupPhoto(dataUrl) {
  if (!supabase) throw new Error('Sign in to restore photos')
  const {data:{user},error:authError} = await supabase.auth.getUser()
  if (authError || !user) throw authError || new Error('Sign in to restore photos')
  const [header,encoded] = dataUrl.split(',')
  const mime = header.slice(5,-7)
  const bytes = Uint8Array.from(atob(encoded), c=>c.charCodeAt(0))
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
  const path = `${user.id}/backup-${crypto.randomUUID()}.${ext}`
  const {error} = await supabase.storage.from('photos').upload(path,new Blob([bytes],{type:mime}),{contentType:mime,upsert:false})
  if (error) throw error
  return path
}

// * Bulk remove. Supabase caps a single remove() call, so this goes in batches.
export async function deletePhotos(paths) {
  if (!supabase || paths.length === 0) return { error: null }
  for (let i = 0; i < paths.length; i += 50) {
    const batch = paths.slice(i, i + 50)
    const { error } = await supabase.storage.from('photos').remove(batch)
    if (error) return { error }
    batch.forEach(p => urlCache.delete(p))
    await removeOfflinePhotos(batch).catch(() => {})
  }
  return { error: null }
}

// * Signed URLs are valid for 60 min but cached for only 50 min to avoid
// * serving an expired URL in the last window before the signature expires.
// ! The cache is module-level and never cleared on sign-out. Entries are per-path and
// ! paths are namespaced by user id, so this can't leak one account's photo to
// ! another within a session, but the map does grow for the life of the page.
const urlCache = new Map()
const pendingUrls = new Map()
export async function getPhotoUrl(path, refresh = false) {
  if (!supabase || !path) return null
  if (refresh) urlCache.delete(path)
  const hit = urlCache.get(path)
  if (hit && hit.expires > Date.now()) return hit.url
  if (pendingUrls.has(path)) return pendingUrls.get(path)
  const request = (async () => {
    try {
      const { data, error } = await supabase.storage.from('photos').createSignedUrl(path, 3600)
      if (error || !data?.signedUrl) return null
      urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 })
      return data.signedUrl
    } catch { return null }
  })()
  pendingUrls.set(path, request)
  try { return await request } finally { pendingUrls.delete(path) }
}
