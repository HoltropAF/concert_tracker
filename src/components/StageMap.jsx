import { useId, useMemo, useRef } from 'react'
import { PIN, VIEW, drawList, placePin, stagePalette } from '../lib/stageLayout'
import { hueOfAccent } from '../lib/barPalette'

export const ACCENT_HEX = { violet: '#a78bfa', sky: '#38bdf8', amber: '#fb923c', rose: '#fb7185', afterglow: '#e879f9' }
export const paletteFor = settings => {
  const theme = settings?.colorTheme || 'purple'
  return stagePalette({ hue: hueOfAccent(ACCENT_HEX[settings?.accentColor] || ACCENT_HEX.violet, theme), mono: theme === 'mono', light: !!settings?.lightMode })
}

// * Draws a venue layout with our own SVG elements and the pin. With `onPick` the pin can be
// * placed by tapping, dragged, nudged with the arrow buttons or keys (Shift for bigger steps)
// * and removed with Delete.
const ARROWS = [{ key: 'ArrowLeft', word: 'left', sign: '←', dx: -1, dy: 0 }, { key: 'ArrowUp', word: 'up', sign: '↑', dx: 0, dy: -1 }, { key: 'ArrowDown', word: 'down', sign: '↓', dx: 0, dy: 1 }, { key: 'ArrowRight', word: 'right', sign: '→', dx: 1, dy: 0 }]

export default function StageMap({ layout, settings, spot, onPick = null, onRemove = null }) {
  const id = useId().replace(/:/g, '')
  const palette = useMemo(() => paletteFor(settings), [settings])
  const shapes = useMemo(() => drawList(layout, palette), [layout, palette])
  const clips = [...new Map(shapes.filter(s => s.clip).map(s => [s.clip.id, s.clip])).values()]
  const pin = spot && spot.x != null ? spot : null
  const dragging = useRef(false)
  const at = e => {
    const box = e.currentTarget.getBoundingClientRect()
    onPick(placePin((e.clientX - box.left) * VIEW.w / box.width, (e.clientY - box.top) * VIEW.h / box.height))
  }
  const down = e => { if (e.button > 0) return; dragging.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); at(e) }
  const stop = () => { dragging.current = false }
  const nudge = (dx, dy) => onPick(pin ? placePin(pin.x + dx, pin.y + dy) : placePin(VIEW.cx, VIEW.cy))
  const keys = e => {
    const step = e.shiftKey ? 40 : 6
    const move = ARROWS.find(a => a.key === e.key)
    if (move) { e.preventDefault(); nudge(move.dx * step, move.dy * step) }
    else if (e.key === 'Enter' && !pin) { e.preventDefault(); nudge(0, 0) }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && pin && onRemove) { e.preventDefault(); onRemove() }
  }
  const label = onPick ? `${layout.name} drawing. Tap or drag to place your pin, or move it with the arrow keys. ${pin ? 'Pin placed.' : 'No pin yet.'}` : `${layout.name} drawing${pin ? ' with your pin' : ''}`
  return (
    <div data-keep-colour="" style={{ borderRadius: 14, overflow: 'hidden', background: palette.background }}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role={onPick ? 'application' : 'img'} aria-label={label} tabIndex={onPick ? 0 : undefined}
        onPointerDown={onPick ? down : undefined} onPointerMove={onPick ? e => { if (dragging.current) at(e) } : undefined} onPointerUp={stop} onPointerCancel={stop} onKeyDown={onPick ? keys : undefined} style={{ display: 'block', width: '100%', cursor: onPick ? 'crosshair' : 'default', touchAction: onPick ? 'none' : 'auto' }}>
        <defs>{clips.map(c => <clipPath key={c.id} id={id + c.id}><path d={c.d} clipRule="evenodd" /></clipPath>)}</defs>
        {shapes.map((s, i) => s.text !== undefined
          ? <text key={i} x={s.x} y={s.y} fill={s.fill} textAnchor="middle" style={{ fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: s.size || 16 }}>{s.text}</text>
          : <path key={i} d={s.d} fill={s.fill || 'none'} stroke={s.stroke} strokeWidth={s.width} strokeLinejoin={s.join} clipPath={s.clip ? `url(#${id}${s.clip.id})` : undefined} />)}
        {pin && (
          <g data-pin="" transform={`translate(${pin.x} ${pin.y})`}>
            <path d={PIN.path} fill={palette.pin} stroke={palette.pinEdge} strokeWidth="4" strokeLinejoin="round" />
            <circle {...PIN.hole} fill={palette.pinEdge} />
          </g>
        )}
      </svg>
      {onPick && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: 6 }}>
          {ARROWS.map(a => <button key={a.key} type="button" aria-label={`Move pin ${a.word}`} onClick={() => nudge(a.dx * 6, a.dy * 6)} style={{ flex: 1, maxWidth: 64, minHeight: 44, borderRadius: 10, border: `1px solid ${palette.words}`, background: 'none', color: palette.stage, fontSize: 20, cursor: 'pointer' }}>{a.sign}</button>)}
        </div>
      )}
    </div>
  )
}
