import { useState } from 'react'
import Dialog from './Dialog'
import StageMap from './StageMap'
import { VIEW, layoutById, layoutChoices, layoutIdFor, parseLayoutCode, readLayouts, spotOf, spotText, suggestLayout } from '../lib/stageLayout'

// * "Where you were": a small drawing on the show, and the pop-up to drop, move or remove your pin,
// * pick the layout and add a new layout from a code.
const MONO = "'DM Mono', monospace"
const field = { width: '100%', boxSizing: 'border-box', minHeight: 44, background: '#0c0c14', border: '1px solid #2a2750', borderRadius: 8, color: '#e2e0ff', padding: '6px 10px', fontSize: 14, marginTop: 3 }
const ghost = { minHeight: 44, padding: '0 14px', borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#c4c2f0', fontFamily: MONO, fontSize: 12, cursor: 'pointer' }
const main = { ...ghost, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700 }

function Editor({ concert, concerts, settings, onSave, onUpdateSetting, onClose }) {
  const existing = spotOf(concert)
  const added = readLayouts(settings.stageLayouts)
  const [layoutId, setLayoutId] = useState(existing ? layoutIdFor(concert, existing.layout) : suggestLayout(concerts, concert))
  const [pin, setPin] = useState(existing && existing.x != null ? { x: existing.x, y: existing.y } : null)
  const [block, setBlock] = useState(existing?.block || '')
  const [row, setRow] = useState(existing?.row || '')
  const [code, setCode] = useState('')
  const [codeMessage, setCodeMessage] = useState('')
  const layout = layoutById(layoutId, settings.stageLayouts)
  const save = () => {
    const spot = { layout: layoutId, ...(pin || {}), block: block.trim().slice(0, 30), row: row.trim().slice(0, 30) }
    onSave({ ...concert, spot: pin || spot.block || spot.row ? spot : null })
    onClose()
  }
  const add = async () => {
    try {
      const parsed = parseLayoutCode(code)
      if (added.length >= 20) throw new Error('You already have 20 layouts. Remove one first.')
      const id = `l-${Date.now().toString(36)}`
      const result = await onUpdateSetting('stageLayouts', [...added, { id, layout: parsed }])
      if (result?.error) throw new Error('Could not save the layout.')
      setLayoutId(id); setCode(''); setCodeMessage(`Added "${parsed.name}".`)
    } catch (e) { setCodeMessage(e.message || 'That layout code does not work.') }
  }
  const removeLayout = () => { onUpdateSetting('stageLayouts', added.filter(l => l.id !== layoutId)); setLayoutId(layoutIdFor(concert, null)) }
  return (
    <Dialog title="Where you were" onClose={onClose}>
      <label style={{ display: 'block', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)', margin: '6px 0 8px' }}>Layout
        <select value={layoutId} onChange={e => setLayoutId(e.target.value)} style={field}>
          {layoutChoices(concert, settings.stageLayouts).map(group => <optgroup key={group.label} label={group.label}>{group.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}
        </select>
      </label>
      <StageMap layout={layout} settings={settings} spot={pin} onPick={setPin} onRemove={() => setPin(null)} />
      <p style={{ fontSize: 11.5, color: 'var(--text-muted)', fontFamily: MONO, lineHeight: 1.5, margin: '6px 0' }}>Tap the drawing to drop your pin, then drag it or nudge it with the arrows.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <label style={{ flex: '1 1 110px', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Block (optional)<input value={block} maxLength={30} onChange={e => setBlock(e.target.value)} style={field} /></label>
        <label style={{ flex: '1 1 90px', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Row (optional)<input value={row} maxLength={30} onChange={e => setRow(e.target.value)} style={field} /></label>
      </div>
      <details style={{ marginTop: 10 }}>
        <summary style={{ minHeight: 40, cursor: 'pointer', fontSize: 13, color: 'var(--accent)' }}>Add a layout</summary>
        <label style={{ display: 'block', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)' }}>Layout code
          <textarea value={code} onChange={e => { setCode(e.target.value); setCodeMessage('') }} rows={4} spellCheck={false} style={{ ...field, fontFamily: MONO, fontSize: 11 }} />
        </label>
        <button type="button" style={{ ...ghost, width: '100%', marginTop: 6 }} disabled={!code.trim()} onClick={add}>Add this layout</button>
        {added.some(l => l.id === layoutId) && <button type="button" style={{ ...ghost, width: '100%', marginTop: 6, color: '#fda4af' }} onClick={removeLayout}>Remove the chosen layout</button>}
      </details>
      {codeMessage && <p role="status" style={{ fontSize: 12, color: '#fbbf24', lineHeight: 1.5 }}>{codeMessage}</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {existing && <button type="button" style={{ ...ghost, color: '#fda4af' }} onClick={() => { onSave({ ...concert, spot: null }); onClose() }}>Remove</button>}
        <button type="button" style={{ ...main, flex: 1 }} disabled={!pin && !block.trim() && !row.trim()} onClick={save}>Save</button>
      </div>
    </Dialog>
  )
}

// * The show's picture turns into the venue drawing with your pin and back again. With Reduce
// * Motion (or Animations off) the two cross-fade instead of turning.
const CSS = `
@keyframes st-hint-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes st-hint-float{0%,100%{transform:none}50%{transform:translateY(-3px)}}
.st-hint{animation:st-hint-in 1.2s ease .5s both,st-hint-float 4.5s ease-in-out 1.7s infinite}
:root[data-motion="reduced"] .st-hint{animation:none}
@media (prefers-reduced-motion:reduce){.st-hint{animation:none}}
.st-face [role="button"]{pointer-events:auto}
.st-face{position:absolute;inset:0;z-index:1;pointer-events:none;border-radius:12px;overflow:hidden;visibility:hidden;transform:rotateY(90deg);transition:transform .18s ease-in,visibility 0s .18s,opacity .25s}
.st-face[data-on]{visibility:visible;transform:rotateY(0);transition:transform .18s ease-out .18s,visibility 0s .18s,opacity .25s}
:root[data-motion="reduced"] .st-face{transform:none;opacity:0;transition:opacity .25s,visibility 0s .25s}
:root[data-motion="reduced"] .st-face[data-on]{opacity:1;transition:opacity .25s}
@media (prefers-reduced-motion:reduce){.st-face{transform:none;opacity:0;transition:opacity .25s,visibility 0s .25s}.st-face[data-on]{transform:none;opacity:1;transition:opacity .25s}}
`
const pill = { background: 'rgba(12,12,20,0.82)', color: '#f2f1ff', borderRadius: 99, padding: '5px 10px', fontFamily: MONO, fontSize: 11, lineHeight: 1.3 }

export default function SpotCard({ concert, concerts = [], settings = {}, onSave, onUpdateSetting, photo = null }) {
  const [open, setOpen] = useState(false)
  const [map, setMap] = useState(false)
  const spot = spotOf(concert)
  const layout = layoutById(spot ? layoutIdFor(concert, spot.layout) : suggestLayout(concerts, concert), settings.stageLayouts)
  const can = !!onSave && !!onUpdateSetting
  return (
    <div style={{ position: 'relative', aspectRatio: `${VIEW.w} / ${VIEW.h}`, marginBottom: 14 }}>
      <style>{CSS}</style>
      <div className="st-face" data-on={map ? undefined : ''} aria-hidden={map}>
        {photo || (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, border: '1px dashed #2e2e50', borderRadius: 12, background: '#13131f', boxSizing: 'border-box' }}>
            <span aria-hidden="true" style={{ fontSize: 34 }}>🎫</span>
            <span style={{ fontFamily: MONO, fontSize: 12, color: 'var(--text-muted)' }}>No picture yet</span>
          </div>
        )}
      </div>
      <div className="st-face" data-on={map ? '' : undefined} aria-hidden={!map}>
        <StageMap layout={layout} settings={settings} spot={spot} />
        {spot && spotText(spot) && <span style={{ ...pill, position: 'absolute', left: 8, top: 8, maxWidth: '60%', overflowWrap: 'anywhere' }}>{spotText(spot)}</span>}
      </div>
      <button type="button" onClick={() => setMap(v => !v)} aria-pressed={map} aria-label={map ? 'Show the picture' : spot ? `Show where you were${spotText(spot) ? `: ${spotText(spot)}` : ''}` : 'Show the venue drawing'}
        style={{ position: 'absolute', inset: 0, width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', borderRadius: 12 }}>
      </button>
      <span key={map ? 'back' : 'front'} aria-hidden="true" className="st-hint" style={{ ...pill, position: 'absolute', right: 8, bottom: 8, zIndex: 2, pointerEvents: 'none' }}>{map ? '📷 Tap for photo' : '📍 Tap for venue'}</span>
      {map && can && <button type="button" onClick={() => setOpen(true)} style={{ ...pill, position: 'absolute', right: 8, top: 8, zIndex: 2, minHeight: 36, border: '1px solid #56507a', cursor: 'pointer' }}>{spot ? 'Edit pin' : 'Add your pin'}</button>}
      {open && <Editor concert={concert} concerts={concerts} settings={settings} onSave={onSave} onUpdateSetting={onUpdateSetting} onClose={() => setOpen(false)} />}
    </div>
  )
}
