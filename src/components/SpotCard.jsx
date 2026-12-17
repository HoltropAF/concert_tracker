import { useState } from 'react'
import Dialog from './Dialog'
import StageMap from './StageMap'
import { BUILT_IN, layoutById, parseLayoutCode, readLayouts, spotOf, spotText, suggestLayout } from '../lib/stageLayout'

// * "Where you were": a small drawing on the show, and the pop-up to drop, move or remove your pin,
// * pick the layout and add a new layout from a code.
const MONO = "'DM Mono', monospace"
const field = { width: '100%', boxSizing: 'border-box', minHeight: 44, background: '#0c0c14', border: '1px solid #2a2750', borderRadius: 8, color: '#e2e0ff', padding: '6px 10px', fontSize: 14, marginTop: 3 }
const ghost = { minHeight: 44, padding: '0 14px', borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#c4c2f0', fontFamily: MONO, fontSize: 12, cursor: 'pointer' }
const main = { ...ghost, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700 }

function Editor({ concert, concerts, settings, onSave, onUpdateSetting, onClose }) {
  const existing = spotOf(concert)
  const added = readLayouts(settings.stageLayouts)
  const [layoutId, setLayoutId] = useState(existing?.layout || suggestLayout(concerts, concert))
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
  const removeLayout = () => { onUpdateSetting('stageLayouts', added.filter(l => l.id !== layoutId)); setLayoutId('end') }
  return (
    <Dialog title="Where you were" onClose={onClose}>
      <label style={{ display: 'block', fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)', margin: '6px 0 8px' }}>Layout
        <select value={layoutId} onChange={e => setLayoutId(e.target.value)} style={field}>
          {Object.entries(BUILT_IN).map(([id, l]) => <option key={id} value={id}>{l.name}</option>)}
          {added.map(l => <option key={l.id} value={l.id}>{l.layout.name}</option>)}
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

export default function SpotCard({ concert, concerts = [], settings = {}, onSave, onUpdateSetting }) {
  const [open, setOpen] = useState(false)
  const spot = spotOf(concert)
  const can = !!onSave && !!onUpdateSetting
  return (
    <div style={{ marginBottom: 14 }}>
      {spot ? (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ width: 132, flex: 'none' }}><StageMap layout={layoutById(spot.layout, settings.stageLayouts)} settings={settings} spot={spot} /></div>
          <div style={{ flex: '1 1 120px', minWidth: 0 }}>
            <div style={{ fontSize: 10, fontFamily: MONO, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Where you were</div>
            {spotText(spot) && <div style={{ fontSize: 13, color: '#e2e0ff', overflowWrap: 'anywhere' }}>{spotText(spot)}</div>}
            {can && <button type="button" onClick={() => setOpen(true)} style={{ ...ghost, marginTop: 4, minHeight: 36 }}>Edit</button>}
          </div>
        </div>
      ) : can ? <button type="button" onClick={() => setOpen(true)} style={{ ...ghost, width: '100%' }}>📍 Add where you were</button> : null}
      {open && <Editor concert={concert} concerts={concerts} settings={settings} onSave={onSave} onUpdateSetting={onUpdateSetting} onClose={() => setOpen(false)} />}
    </div>
  )
}
