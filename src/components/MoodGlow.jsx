import { useEffect, useState } from 'react'
import { dominantColour, moodHex } from '../lib/moodColour'
import { getPhotoUrl, readOfflinePhoto } from '../lib/photos'
import { canPlay } from '../lib/funPrefs'
import { useFunPrefs } from '../hooks/useFunPrefs'

const cache = new Map() // photo path -> hex or null, for this session

// * Reads the cover photo in the browser, shrinks it to 40x40 and picks its dominant
// * colour. The photo is fetched from the same private storage the app already uses;
// * nothing is sent anywhere. Any failure (offline, blocked, no photo) means no glow.
async function colourOf(path) {
  if (cache.has(path)) return cache.get(path)
  let hex = null
  try {
    let blob = navigator.onLine === false ? await readOfflinePhoto(path) : null
    if (!blob) {
      const url = await getPhotoUrl(path)
      if (url) blob = await (await fetch(url, { mode: 'cors' })).blob()
    }
    if (!blob) blob = await readOfflinePhoto(path)
    if (blob) {
      const bitmap = await createImageBitmap(blob, { resizeWidth: 40, resizeHeight: 40 })
      const canvas = document.createElement('canvas'); canvas.width = 40; canvas.height = 40
      const ctx = canvas.getContext('2d'); ctx.drawImage(bitmap, 0, 0, 40, 40)
      hex = moodHex(dominantColour(ctx.getImageData(0, 0, 40, 40).data, 2))
    }
  } catch { hex = null }
  cache.set(path, hex)
  return hex
}

export const colourFromBlob = async blob => {
  const bitmap = await createImageBitmap(blob, { resizeWidth: 40, resizeHeight: 40 })
  const canvas = document.createElement('canvas'); canvas.width = 40; canvas.height = 40
  const ctx = canvas.getContext('2d'); ctx.drawImage(bitmap, 0, 0, 40, 40)
  return moodHex(dominantColour(ctx.getImageData(0, 0, 40, 40).data, 2))
}

// * A stage-light wash at the top of a show page, in the cover photo's colour.
export default function MoodGlow({ path, override = null }) {
  const { prefs } = useFunPrefs()
  const [hex, setHex] = useState(override)
  useEffect(() => {
    let live = true
    if (override) { setHex(override); return undefined }
    if (!path || !prefs.mood) { setHex(null); return undefined }
    colourOf(path).then(c => { if (live) setHex(c) })
    return () => { live = false }
  }, [path, prefs.mood, override])
  if (!hex || !prefs.mood) return null
  return <div aria-hidden="true" data-mood-glow="" className={canPlay('animations') ? 'mood-glow mood-sway' : 'mood-glow'} style={{ '--mood': hex }} />
}
