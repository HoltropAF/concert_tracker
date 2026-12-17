import { useEffect, useMemo, useState } from 'react'
import Dialog from './Dialog'
import { planSheet, sheetItems } from '../lib/setlistSheet'
import { starOf } from '../lib/songOfNight'
import { drawSetlistSheet, drawSpotImage, sheetMeasure, shareCanvases } from '../lib/shareImage'
import { layoutById, spotOf, spotText } from '../lib/stageLayout'
import { paletteFor } from './StageMap'

// * Share > Setlist sheet: a preview of the night as the taped setlist on stage, then share or save it.
export default function SetlistSheet({ concert, performers, meta, settings = {}, onNotify = () => {}, onClose }) {
  const spot = spotOf(concert)
  const [withSpot, setWithSpot] = useState(false)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  // Wait for the fonts, so the measured widths match what is drawn.
  useEffect(() => { let live = true; Promise.resolve(globalThis.document?.fonts?.ready).then(() => { if (live) setReady(true) }); return () => { live = false } }, [])
  const canvases = useMemo(() => {
    if (!ready) return []
    const plan = planSheet(sheetItems(performers, { criedSong: concert.criedSong, star: starOf(concert) }), sheetMeasure())
    const pages = plan.pages.map((_, i) => drawSetlistSheet(plan, i, meta))
    const mine = spotOf(concert)
    if (withSpot && mine) pages.push(drawSpotImage(layoutById(mine.layout, settings.stageLayouts), paletteFor(settings), mine, { artist: meta.artist, where: meta.where, spot: spotText(mine) }))
    return pages
  }, [ready, performers, concert, meta, withSpot, settings])
  const urls = useMemo(() => canvases.map(c => c.toDataURL('image/png')), [canvases])
  const current = Math.min(page, Math.max(0, urls.length - 1))
  const share = async () => {
    setBusy(true)
    try {
      const result = await shareCanvases(canvases, `${concert.artist}-${concert.date}-setlist`.replace(/\s+/g, '-'), concert.artist)
      if (result === 'downloaded') onNotify(canvases.length > 1 ? 'Images downloaded' : 'Image downloaded')
      else if (result === 'failed') onNotify('Could not create image', 'error')
      else if (result === 'shared') onClose()
    } catch { onNotify('Could not create image', 'error') }
    setBusy(false)
  }
  const nav = { flex: 1, minHeight: 44, borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }
  return (
    <Dialog title="Setlist sheet" onClose={onClose}>
      <div style={{ display: 'flex', justifyContent: 'center', background: '#0f0f18', borderRadius: 12, padding: 8, minHeight: 120, marginTop: 8 }}>
        {urls[current]
          ? <img src={urls[current]} alt={`Setlist sheet, picture ${current + 1} of ${urls.length}`} style={{ maxWidth: '100%', maxHeight: '50vh', objectFit: 'contain', borderRadius: 6 }} />
          : <span style={{ color: '#9491b8', fontSize: 13, alignSelf: 'center' }}>Preparing your sheet…</span>}
      </div>
      {urls.length > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <button type="button" onClick={() => setPage(Math.max(0, current - 1))} disabled={current === 0} style={{ ...nav, opacity: current === 0 ? 0.4 : 1 }}>Previous</button>
          <span style={{ fontSize: 12, color: '#c4c2f0', whiteSpace: 'nowrap' }}>{current + 1} of {urls.length}</span>
          <button type="button" onClick={() => setPage(Math.min(urls.length - 1, current + 1))} disabled={current === urls.length - 1} style={{ ...nav, opacity: current === urls.length - 1 ? 0.4 : 1 }}>Next</button>
        </div>
      )}
      {spot && <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontSize: 13, color: '#c4c2f0' }}><input type="checkbox" checked={withSpot} onChange={e => { setWithSpot(e.target.checked); setPage(0) }} /> Add a picture of where I was</label>}
      <button type="button" onClick={share} disabled={!urls.length || busy} style={{ width: '100%', minHeight: 48, marginTop: 10, borderRadius: 10, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700, fontSize: 15, cursor: 'pointer', opacity: !urls.length || busy ? 0.6 : 1 }}>{busy ? 'Working…' : urls.length > 1 ? `Share ${urls.length} pictures` : 'Share'}</button>
    </Dialog>
  )
}
