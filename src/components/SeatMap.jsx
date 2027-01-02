import { useBackButton } from '../hooks/useBackButton'
import { LEVEL } from '../lib/backStack'
import { useEffect, useRef, useState } from 'react'
import Dialog from './Dialog'
import { paletteFor } from './StageMap'
import { PIN, VIEW, placePin } from '../lib/stageLayout'
import { deleteConcertPhoto, getPhotoUrl, readOfflinePhoto, uploadSeatMapImage } from '../lib/photos'
import { MAX_IMAGE, seatPrompt, isStanding, readSeatZip, seatMapOf } from '../lib/seatMap'

// * Your own seat map: the picture with your pin, the four steps to make one with your own
// * AI app, the check before saving and the pin pop-up.
const MONO = "'DM Mono', monospace"
const ghost = { minHeight: 44, padding: '0 14px', borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#c4c2f0', fontFamily: MONO, fontSize: 12, cursor: 'pointer' }
const main = { ...ghost, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700 }
const link = { background: 'none', border: 0, padding: 0, minHeight: 40, color: 'var(--accent)', textDecoration: 'underline', fontSize: 12, cursor: 'pointer' }
const field = { width: '100%', boxSizing: 'border-box', minHeight: 44, background: '#0c0c14', border: '1px solid #2a2750', borderRadius: 8, color: '#e2e0ff', padding: '6px 10px', fontSize: 14, marginTop: 3 }
const pill = { background: 'rgba(12,12,20,0.82)', color: '#f2f1ff', borderRadius: 99, padding: '5px 10px', fontFamily: MONO, fontSize: 11, lineHeight: 1.3 }
const ARROWS = [['ArrowLeft', 'left', '←', -1, 0], ['ArrowUp', 'up', '↑', 0, -1], ['ArrowDown', 'down', '↓', 0, 1], ['ArrowRight', 'right', '→', 1, 0]]

export const seatText = map => map ? [map.block && `Block ${map.block}`, map.row && `row ${map.row}`].filter(Boolean).join(', ') : ''

function useStoredImage(path) {
  const [state, setState] = useState({ url: null, failed: false })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let on = true, local
    setState({ url: null, failed: false })
    const load = async () => {
      let url = navigator.onLine === false ? null : await getPhotoUrl(path, attempt > 0)
      if (!url) {
        const saved = await readOfflinePhoto(path)
        if (saved && on) url = local = URL.createObjectURL(saved)
      }
      if (on) setState({ url, failed: !url })
    }
    load()
    return () => { on = false; if (local) URL.revokeObjectURL(local) }
  }, [path, attempt])
  return { ...state, retry: () => setAttempt(n => n + 1) }
}

// * The map fitted in the 910x715 frame of the venue drawings, with the pin on top. The
// * picture is tinted with your colour scheme, like the rest of the app.
export function SeatMapView({ map, settings = {}, pin = map.pin, onPick = null, onRemove = null }) {
  const { url, failed, retry } = useStoredImage(settings.lightMode ? map.light : map.dark)
  const dragging = useRef(false)
  const palette = paletteFor(settings)
  const at = e => {
    const box = e.currentTarget.getBoundingClientRect()
    onPick(placePin((e.clientX - box.left) * VIEW.w / box.width, (e.clientY - box.top) * VIEW.h / box.height))
  }
  const down = e => { if (e.button > 0) return; dragging.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); at(e) }
  const stop = () => { dragging.current = false }
  const nudge = (dx, dy) => onPick(pin ? placePin(pin.x + dx, pin.y + dy) : placePin(VIEW.cx, VIEW.cy))
  const keys = e => {
    const step = e.shiftKey ? 40 : 6
    const move = ARROWS.find(a => a[0] === e.key)
    if (move) { e.preventDefault(); nudge(move[3] * step, move[4] * step) }
    else if (e.key === 'Enter' && !pin) { e.preventDefault(); nudge(0, 0) }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && pin && onRemove) { e.preventDefault(); onRemove() }
  }
  return (
    <div style={{ borderRadius: 12, overflow: 'hidden', background: '#0c0c14' }}>
      <div role={onPick ? 'application' : 'img'} tabIndex={onPick ? 0 : undefined}
        aria-label={onPick ? `Your seat map. Tap or drag to place your pin, or move it with the arrow keys. ${pin ? 'Pin placed.' : 'No pin yet.'}` : `Your seat map${pin ? ' with your pin' : ''}`}
        onPointerDown={onPick ? down : undefined} onPointerMove={onPick ? e => { if (dragging.current) at(e) } : undefined} onPointerUp={stop} onPointerCancel={stop} onKeyDown={onPick ? keys : undefined}
        style={{ position: 'relative', aspectRatio: `${VIEW.w} / ${VIEW.h}`, cursor: onPick ? 'crosshair' : 'default', touchAction: onPick ? 'none' : 'auto' }}>
        {url && !failed && <img data-seat-map="" src={url} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} />}
        {pin && (
          <svg data-keep-colour="" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
            <g data-pin="" transform={`translate(${pin.x} ${pin.y})`}>
              <path d={PIN.path} fill={palette.pin} stroke={palette.pinEdge} strokeWidth="4" strokeLinejoin="round" />
              <circle {...PIN.hole} fill={palette.pinEdge} />
            </g>
          </svg>
        )}
        {failed && <span role="button" tabIndex={0} onClick={e => { e.stopPropagation(); retry() }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); retry() } }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#c4c2f0', fontSize: 12, fontFamily: MONO, cursor: 'pointer' }}>↻ Retry seat map</span>}
      </div>
      {onPick && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: 6 }}>
          {ARROWS.map(([key, word, sign, dx, dy]) => <button key={key} type="button" aria-label={`Move pin ${word}`} onClick={() => nudge(dx * 6, dy * 6)} style={{ ...ghost, flex: 1, maxWidth: 64, fontSize: 20, padding: 0 }}>{sign}</button>)}
        </div>
      )}
    </div>
  )
}

// * Under the picture on a past show: a small copy of the map that opens the pin pop-up.
export function SeatMapThumb({ map, settings, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', marginTop: 8, padding: 8, textAlign: 'left', borderRadius: 12, border: '1px solid #1f1f35', background: '#13131f', cursor: 'pointer' }}>
      <span style={{ width: 64, flexShrink: 0, pointerEvents: 'none' }}><SeatMapView map={map} settings={settings} /></span>
      <span style={{ fontSize: 13, color: '#e2e0ff' }}>Your seat map ›</span>
    </button>
  )
}

export function SeatPinDialog({ concert, settings, onSave, onReplace, onClose }) {
  const map = seatMapOf(concert)
  const standing = isStanding(concert.ticketType)
  const [pin, setPin] = useState(map?.pin || null)
  const [block, setBlock] = useState(map?.block || concert.spot?.block || '')
  const [row, setRow] = useState(map?.row || concert.spot?.row || '')
  const [message, setMessage] = useState('')
  if (!map) return null
  const save = async () => {
    const result = await onSave({ ...concert, seatMap: { ...concert.seatMap, pin, block: standing ? '' : block.trim().slice(0, 30), row: standing ? '' : row.trim().slice(0, 30) } })
    if (result?.error) setMessage('Could not save your pin. Try again.')
    else onClose()
  }
  const remove = async () => {
    if (!window.confirm('Remove this seat map and your pin from the show?')) return
    const result = await onSave({ ...concert, seatMap: null })
    if (result?.error) { setMessage('Could not remove the seat map. Try again.'); return }
    Promise.resolve(result?.synced ?? true).then(synced => { if (synced) [map.dark, map.light].forEach(path => deleteConcertPhoto(path).catch(() => {})) })
    onClose()
  }
  return (
    <Dialog title={standing ? 'Where did you stand?' : 'Your seat'} sub="Tap the map to drop your pin. It’s optional." onClose={onClose}>
      <SeatMapView map={map} settings={settings} pin={pin} onPick={setPin} onRemove={() => setPin(null)} />
      {pin && <button type="button" style={link} onClick={() => setPin(null)}>Remove pin</button>}
      {!standing && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
        <label style={{ flex: '1 1 110px', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Block (optional)<input value={block} maxLength={30} onChange={e => setBlock(e.target.value)} style={field} /></label>
        <label style={{ flex: '1 1 90px', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Row (optional)<input value={row} maxLength={30} onChange={e => setRow(e.target.value)} style={field} /></label>
      </div>}
      {message && <p role="status" style={{ fontSize: 12, color: '#fbbf24' }}>{message}</p>}
      <button type="button" style={{ ...main, width: '100%', marginTop: 10 }} onClick={save}>Save</button>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button type="button" style={link} onClick={onReplace}>Replace seat map</button>
        <button type="button" style={{ ...link, color: '#fda4af' }} onClick={remove}>Remove</button>
      </div>
    </Dialog>
  )
}

const STEPS_CSS = `
.st-how{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:18px;counter-reset:how}
.st-how li{counter-increment:how;position:relative;padding-left:44px;min-height:44px}
.st-how li::before{content:counter(how);position:absolute;left:0;top:8px;width:28px;height:28px;box-sizing:border-box;border-radius:50%;border:1.5px solid var(--accent);display:grid;place-items:center;font:700 13px 'DM Mono',monospace;color:var(--accent);background:#13131f}
.st-how li[data-done]::before{content:'✓';background:var(--accent);color:#0c0c14}
.st-how li:not(:last-child)::after{content:'';position:absolute;left:13px;top:38px;bottom:-24px;border-left:2px dashed #3a3560}
.st-how b{display:block;font-size:13.5px;line-height:1.3;padding-top:6px;color:#e2e0ff}
.st-how small{display:block;font-size:11.5px;line-height:1.5;color:var(--text-muted);margin-top:2px}
`
const stepButton = next => ({ ...ghost, borderRadius: 99, padding: '0 20px', fontWeight: 700, fontSize: 13, border: 0, background: next ? 'var(--accent)' : '#25223f', color: next ? '#0c0c14' : '#e2e0ff' })

function FilePick({ label, accept, onFile, style, disabled }) {
  const input = useRef(null)
  return <>
    <button type="button" style={style} disabled={disabled} onClick={() => input.current.click()}>{label}</button>
    <input ref={input} type="file" accept={accept} hidden onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onFile(file) }} />
  </>
}

const checkImage = async file => {
  if (file.size > MAX_IMAGE) throw new Error('That image is too big (10 MB at most).')
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('Could not read that image.')
  bitmap.close?.()
  return file
}

// * A single picture has to be see-through around the map, or it can't sit on both backgrounds.
const checkClear = async file => {
  await checkImage(file)
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  context.imageSmoothingEnabled = false
  context.drawImage(bitmap, 0, 0, 64, 64)
  bitmap.close?.()
  const { data } = context.getImageData(0, 0, 64, 64)
  if (![3, 63 * 4 + 3, 64 * 63 * 4 + 3, 64 * 64 * 4 - 1].some(i => data[i] < 16)) throw new Error('That image has a background. Ask your AI app for a transparent one.')
  return file
}

export function SeatMapSheet({ concert, settings = {}, onSave, onClose, onSaved = () => {} }) {
  const [copied, setCopied] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)
  const [two, setTwo] = useState(false)
  const [picked, setPicked] = useState({})
  const [urls, setUrls] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const prompt = seatPrompt(concert)
  const ready = !!(picked.single || (picked.dark && picked.light))
  // Back on the check screen returns to the steps.
  useBackButton(() => { setPicked({}); setMessage('') }, ready, LEVEL.inner)
  useEffect(() => {
    if (!ready) { setUrls(null); return }
    const next = Object.fromEntries(Object.entries(picked).map(([name, file]) => [name, URL.createObjectURL(file)]))
    setUrls(next)
    return () => Object.values(next).forEach(url => URL.revokeObjectURL(url))
  }, [ready, picked])

  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); setMessage('') }
    catch { setShowPrompt(true); setMessage('Copying didn’t work. Select the text below and copy it.') }
  }
  const importFile = async file => {
    setMessage(''); setBusy(true)
    try {
      if (/zip/i.test(file.type) || /\.zip$/i.test(file.name)) {
        const found = await readSeatZip(await file.arrayBuffer())
        const png = name => new Blob([found[name]], { type: 'image/png' })
        setPicked(found.seatmap ? { single: await checkClear(png('seatmap')) } : { dark: await checkImage(png('dark')), light: await checkImage(png('light')) })
      } else setPicked({ single: await checkClear(file) })
    } catch (e) { setMessage(e.message) }
    setBusy(false)
  }
  const pickOne = name => async file => {
    setMessage('')
    try { const image = await checkImage(file); setPicked(p => ({ ...p, [name]: image })) }
    catch (e) { setMessage(e.message) }
  }
  const save = async () => {
    setBusy(true); setMessage('')
    const uploaded = []
    try {
      for (const name of picked.single ? ['single'] : ['dark', 'light']) uploaded.push(await uploadSeatMapImage(concert.id, name, picked[name]))
      const old = seatMapOf(concert)
      // A new map starts without a pin: the old one may point somewhere else on it.
      const result = await onSave({ ...concert, seatMap: { dark: uploaded[0], light: uploaded[uploaded.length - 1], pin: null, block: old?.block || '', row: old?.row || '' } })
      if (result?.error) throw new Error('save')
      if (old) Promise.resolve(result?.synced ?? true).then(synced => { if (synced) [old.dark, old.light].forEach(path => deleteConcertPhoto(path).catch(() => {})) })
      onSaved()
      onClose()
    } catch {
      uploaded.forEach(path => deleteConcertPhoto(path).catch(() => {}))
      setMessage('Could not save the seat map. Check your connection and try again.')
      setBusy(false)
    }
  }
  const note = message && <p role="status" style={{ fontSize: 12, color: '#fbbf24', lineHeight: 1.5 }}>{message}</p>

  if (urls) {
    const first = settings.lightMode ? 'light' : 'dark'
    const other = first === 'dark' ? 'light' : 'dark'
    const preview = { display: 'block', width: '100%', aspectRatio: `${VIEW.w} / ${VIEW.h}`, objectFit: 'contain', borderRadius: 10, border: '1px solid #2a2750' }
    return (
      <Dialog title="Looks right?" sub="Check the sections and labels." onClose={onClose}>
        {urls.single
          ? <div style={{ borderRadius: 10, border: '1px solid #2a2750', background: '#0c0c14' }}><img data-seat-map="" src={urls.single} alt="Your seat map" style={{ ...preview, border: 0 }} /></div>
          : <>
            <img data-seat-map="" src={urls[first]} alt={`Seat map, ${first} version`} style={preview} />
            <img data-seat-map="" src={urls[other]} alt={`Seat map, ${other} version`} style={{ ...preview, width: '45%', margin: '8px auto 0' }} />
            <p style={{ textAlign: 'center', fontFamily: MONO, fontSize: 11, color: 'var(--text-muted)' }}>Dark and light versions found.</p>
          </>}
        {note}
        <button type="button" style={{ ...main, width: '100%' }} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save seat map'}</button>
        <button type="button" style={{ ...ghost, width: '100%', marginTop: 8 }} disabled={busy} onClick={() => { setPicked({}); setMessage('') }}>Try again</button>
      </Dialog>
    )
  }
  return (
    <Dialog title="Your seat map" sub="Make it with your own AI app." onClose={onClose}>
      <style>{STEPS_CSS}</style>
      <ol className="st-how">
        <li data-done={copied ? '' : undefined}><b>Screenshot the seat map</b><small>From the venue or ticket site, as sharp as you can.</small></li>
        <li data-done={copied ? '' : undefined}>
          <button type="button" style={stepButton(!copied)} onClick={copy}>{copied ? '✓ Copied' : 'Copy prompt'}</button>
          <div><button type="button" style={link} aria-expanded={showPrompt} onClick={() => setShowPrompt(v => !v)}>{showPrompt ? 'Hide the prompt' : 'Read the prompt'}</button></div>
          {showPrompt && <textarea readOnly value={prompt} rows={7} aria-label="Prompt" onFocus={e => e.target.select()} style={{ ...field, fontFamily: MONO, fontSize: 10.5 }} />}
        </li>
        <li><b>Send both to your AI app</b><small>Attach the screenshot, paste the prompt, then save the image it gives you. Works best with Claude or ChatGPT.</small></li>
        <li>
          {!two
            ? <><FilePick label={busy ? 'Opening…' : 'Add the image'} accept=".png,.webp,.zip,image/png,image/webp,application/zip" onFile={importFile} disabled={busy} style={stepButton(copied)} />
              <div><button type="button" style={link} onClick={() => { setTwo(true); setMessage('') }}>I have a dark and a light image</button></div></>
            : <><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {['dark', 'light'].map(name => <FilePick key={name} accept="image/png,image/jpeg,image/webp" onFile={pickOne(name)} style={stepButton(!picked[name])} label={`${picked[name] ? '✓ ' : ''}${name === 'dark' ? 'Dark' : 'Light'} image`} />)}
              </div>
              <button type="button" style={link} onClick={() => { setTwo(false); setPicked({}); setMessage('') }}>Use one image instead</button></>}
        </li>
      </ol>
      {note}
    </Dialog>
  )
}

// * On a show that hasn't happened yet: the optional card to add a map, or the map with your pin.
export function SeatMapSection({ concert, settings = {}, onSave, canAdd = false }) {
  const [sheet, setSheet] = useState(false)
  const [pinning, setPinning] = useState(false)
  const map = seatMapOf(concert)
  const save = next => onSave(next, { notify: true })
  if (!map && !canAdd) return null
  return (
    <>
      {map ? (
        <div>
          <SeatMapView map={map} settings={settings} />
          {seatText(map) && <p style={{ margin: '6px 0 0', fontFamily: MONO, fontSize: 11, color: 'var(--text-muted)' }}>{seatText(map)}</p>}
          <button type="button" style={{ ...ghost, width: '100%', marginTop: 8 }} onClick={() => setPinning(true)}>{map.pin ? 'Move my pin' : 'Drop my pin'}</button>
        </div>
      ) : <SeatMapEntry onClick={() => setSheet(true)} />}
      {pinning && <SeatPinDialog concert={concert} settings={settings} onSave={save} onClose={() => setPinning(false)} onReplace={() => { setPinning(false); setSheet(true) }} />}
      {sheet && <SeatMapSheet concert={concert} settings={settings} onSave={save} onClose={() => setSheet(false)} />}
    </>
  )
}

export function SeatMapEntry({ onClick, sub = '4 steps, kept with this show', style }) {
  return (
    <button type="button" onClick={onClick} style={{ display: 'block', width: '100%', minHeight: 56, padding: '10px 14px', textAlign: 'left', borderRadius: 12, border: '1px dashed #3a3560', background: '#13131f', cursor: 'pointer', ...style }}>
      <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--accent)' }}>Add your seat map</span>
      <span style={{ display: 'block', marginTop: 2, fontSize: 11, fontFamily: MONO, color: 'var(--text-muted)' }}>{sub}</span>
    </button>
  )
}
