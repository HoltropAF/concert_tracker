// * Loads a stored show or artist photo on this device: from the offline copy when offline,
// * otherwise from the signed link, falling back to the offline copy. Returns null on any trouble.
import { getPhotoUrl, readOfflinePhoto } from './photos'

export async function loadPhotoBlob(path) {
  if (!path) return null
  try {
    let blob = globalThis.navigator?.onLine === false ? await readOfflinePhoto(path) : null
    if (!blob) { const url = await getPhotoUrl(path); if (url) blob = await (await fetch(url, { mode: 'cors' })).blob() }
    if (!blob) blob = await readOfflinePhoto(path)
    return blob || null
  } catch { return null }
}
export async function loadPhotoBitmap(path) {
  const blob = await loadPhotoBlob(path)
  try { return blob ? await createImageBitmap(blob) : null } catch { return null }
}
