import { useState } from 'react'
import Dialog from './Dialog'

// * Header Share button > this pop-up. Receipt (the tall picture with the purple line on top and
// * "settracker" at the bottom, plus copy text) is the default; the collage is another choice.
// * More receipt-style pictures can be added to this list.
const MONO = "'DM Mono', monospace"
export const SHARE_OPTIONS = [
  { id: 'receipt', icon: '🧾', label: 'Receipt', sub: 'The tall picture, or copy it as text' },
  { id: 'collage', icon: '🖼️', label: 'Collage', sub: 'Setlist and cover, square or story' },
  { id: 'sheet', icon: '📄', label: 'Setlist sheet', sub: 'The whole night as the paper on stage' },
]

export default function ShareMenu({ options = SHARE_OPTIONS, onPick, onClose }) {
  const [choice, setChoice] = useState(options[0].id)
  return (
    <Dialog title="Share this show" sub="Pick a picture. Nothing is uploaded." onClose={onClose}>
      <div role="radiogroup" aria-label="What to share">
        {options.map(o => (
          <button key={o.id} type="button" role="radio" aria-checked={choice === o.id} onClick={() => setChoice(o.id)}
            style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 52, padding: '6px 12px', marginBottom: 8, textAlign: 'left', borderRadius: 10, cursor: 'pointer', color: '#e2e0ff', fontFamily: "'DM Sans', sans-serif", fontSize: 14,
              border: `1px solid ${choice === o.id ? 'var(--accent)' : '#1f1f35'}`, background: choice === o.id ? '#1a1a30' : '#0f0f1a' }}>
            <span aria-hidden="true" style={{ fontSize: 20, width: 26, textAlign: 'center' }}>{o.icon}</span>
            <span><b style={{ display: 'block', fontWeight: 600 }}>{o.label}</b><small style={{ display: 'block', fontFamily: MONO, fontSize: 10.5, color: 'var(--text-muted)' }}>{o.sub}</small></span>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button type="button" onClick={onClose} style={{ flex: 1, minHeight: 44, borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#9491b8', fontFamily: MONO, fontSize: 12, cursor: 'pointer' }}>Cancel</button>
        <button type="button" onClick={() => onPick(choice)} style={{ flex: 1, minHeight: 44, borderRadius: 10, border: 0, background: 'var(--accent)', color: '#0c0c14', fontFamily: MONO, fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>Share</button>
      </div>
    </Dialog>
  )
}
