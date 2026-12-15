import { useState } from 'react'
import { drawCollage } from '../lib/collage'
import { shareCanvas } from '../lib/shareImage'
import { getPhotoUrl, readOfflinePhoto } from '../lib/photos'

async function loadPhoto(path) {
  if (!path) return null
  try {
    let blob = navigator.onLine === false ? await readOfflinePhoto(path) : null
    if (!blob) { const url = await getPhotoUrl(path); if (url) blob = await (await fetch(url, { mode: 'cors' })).blob() }
    if (!blob) blob = await readOfflinePhoto(path)
    return blob ? await createImageBitmap(blob) : null
  } catch { return null }
}

// * "Share as collage": the cover photo (if it can be read), the ticket details and the
// * setlist, drawn on this device and given to the share sheet or downloaded.
export default function ShareCollage({ concert, ratingMax = 5, onNotify = () => {} }) {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      const photo = await loadPhoto(concert.photo)
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a78bfa'
      const result = await shareCanvas(drawCollage(concert, { photo, accent, ratingMax }), `${concert.artist}-${concert.date}.png`.replace(/\s+/g, '-'), `${concert.artist}`)
      if (result === 'downloaded') onNotify('Image downloaded')
      else if (result === 'failed') onNotify('Could not create image', 'error')
    } catch { onNotify('Could not create image', 'error') }
    setBusy(false)
  }
  return (
    <button type="button" onClick={go} disabled={busy} style={{ display: 'block', width: '100%', minHeight: 44, margin: '-4px 0 14px', background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: 'var(--accent)', fontSize: 13, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1 }}>
      {busy ? 'Making your collage…' : 'Share as collage'}
    </button>
  )
}
