import { useEffect, useMemo, useState } from 'react'
import ModalOverlay from './ModalOverlay'
import { DIALOG_SCRIM, DIALOG_CARD, DIALOG_TITLE } from './Dialog'
import { FORMATS, planCollage, drawCollagePage } from '../lib/collage'
import { shareCanvases } from '../lib/shareImage'
import { loadPhotoBitmap } from '../lib/photoLoad'

const loadPhoto = loadPhotoBitmap

const chip = on => ({ flex: '1 1 0', minHeight: 44, borderRadius: 10, border: `1px solid ${on ? 'var(--accent)' : '#2e2e50'}`, background: on ? 'var(--accent)' : 'none', color: on ? '#0c0c14' : '#c4c2f0', fontWeight: on ? 700 : 400, cursor: 'pointer', fontSize: 14 })

function Preview({ concert, ratingMax, onNotify, onClose }) {
  const [format, setFormat] = useState('square')
  const [photo, setPhoto] = useState(null)
  const [loaded, setLoaded] = useState(!concert.photo)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => { let live = true; loadPhoto(concert.photo).then(p => { if (live) { setPhoto(p); setLoaded(true) } }); return () => { live = false } }, [concert.photo])
  const accent = useMemo(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a78bfa', [])
  const plan = useMemo(() => planCollage(concert.setlist, { format, hasPhoto: !!photo, hasRating: Number(concert.rating) > 0 }), [concert, format, photo])
  const canvases = useMemo(() => loaded ? plan.pages.map((_, i) => drawCollagePage(concert, plan, i, { photo, accent, ratingMax, format })) : [], [loaded, plan, concert, photo, accent, ratingMax, format])
  const urls = useMemo(() => canvases.map(c => c.toDataURL('image/png')), [canvases])
  useEffect(() => { if (page >= urls.length) setPage(0) }, [urls.length, page])
  const cut = plan.pages.reduce((n, p) => n + p.more, 0)
  const share = async () => {
    setBusy(true)
    try {
      const result = await shareCanvases(canvases, `${concert.artist}-${concert.date}`.replace(/\s+/g, '-'), concert.artist)
      if (result === 'downloaded') onNotify(canvases.length > 1 ? 'Images downloaded' : 'Image downloaded')
      else if (result === 'failed') onNotify('Could not create image', 'error')
      else if (result === 'shared') onClose()
    } catch { onNotify('Could not create image', 'error') }
    setBusy(false)
  }
  return (
    <ModalOverlay label="Share as collage" onDismiss={onClose} style={DIALOG_SCRIM}>
      <div style={DIALOG_CARD}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <h2 data-initial-focus="" tabIndex={-1} style={DIALOG_TITLE}>Collage</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, background: 'none', border: 0, color: '#9491b8', fontSize: 26, cursor: 'pointer' }}>×</button>
        </div>
        <div role="group" aria-label="Format" style={{ display: 'flex', gap: 8, margin: '8px 0 12px' }}>
          {Object.values(FORMATS).map(f => <button key={f.id} type="button" aria-pressed={format === f.id} onClick={() => { setFormat(f.id); setPage(0) }} style={chip(format === f.id)}>{f.label}</button>)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', background: '#0f0f18', borderRadius: 12, padding: 8, minHeight: 120 }}>
          {!loaded ? <span style={{ color: '#9491b8', fontSize: 13, alignSelf: 'center' }}>Preparing your preview…</span>
            : urls[page] && <img src={urls[page]} alt={`Preview of picture ${page + 1} of ${urls.length}`} style={{ maxWidth: '100%', maxHeight: '38vh', objectFit: 'contain', borderRadius: 8 }} />}
        </div>
        <p role="status" style={{ margin: '8px 0', fontSize: 12, color: '#9491b8', lineHeight: 1.45 }}>
          {plan.pages.length > 1 ? `Your setlist is long, so it is split over ${plan.pages.length} pictures. They are shared together.` : 'Everything fits on one picture.'}
          {cut > 0 ? ` The last ${cut} songs are left out ("+${cut} more").` : ''}
        </p>
        {urls.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <button type="button" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} style={{ ...chip(false), opacity: page === 0 ? 0.4 : 1 }}>Previous</button>
            <span style={{ fontSize: 12, color: '#c4c2f0', whiteSpace: 'nowrap' }}>Picture {page + 1} of {urls.length}</span>
            <button type="button" onClick={() => setPage(p => Math.min(urls.length - 1, p + 1))} disabled={page === urls.length - 1} style={{ ...chip(false), opacity: page === urls.length - 1 ? 0.4 : 1 }}>Next</button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={share} disabled={!loaded || busy} style={{ flex: 2, minHeight: 48, borderRadius: 10, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700, fontSize: 15, cursor: !loaded || busy ? 'default' : 'pointer', opacity: !loaded || busy ? 0.6 : 1 }}>{busy ? 'Working…' : urls.length > 1 ? 'Share all pictures' : 'Share'}</button>
          <button type="button" onClick={onClose} style={{ flex: 1, minHeight: 48, borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#9491b8', cursor: 'pointer' }}>Cancel</button>
        </div>
      </div>
    </ModalOverlay>
  )
}

// * The collage is one of the choices in the Share pop-up: a preview (square or story, one or two
// * pictures) before anything is shared. Everything is drawn on this device.
export default function ShareCollage({ concert, ratingMax = 5, onNotify = () => {}, onClose }) {
  return <Preview concert={concert} ratingMax={ratingMax} onNotify={onNotify} onClose={onClose} />
}
