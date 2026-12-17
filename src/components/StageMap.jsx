import { useId, useMemo } from 'react'
import { VIEW, drawList, stagePalette } from '../lib/stageLayout'
import { hueOfAccent } from '../lib/barPalette'

export const ACCENT_HEX = { violet: '#a78bfa', sky: '#38bdf8', amber: '#fb923c', rose: '#fb7185', afterglow: '#e879f9' }
export const paletteFor = settings => {
  const theme = settings?.colorTheme || 'purple'
  return stagePalette({ hue: hueOfAccent(ACCENT_HEX[settings?.accentColor] || ACCENT_HEX.violet, theme), mono: theme === 'mono', light: !!settings?.lightMode })
}

// * Draws a venue layout with our own SVG elements and the pin. With `onPick` the drawing can be
// * tapped, and arrow keys move the pin (Shift for bigger steps, Delete removes it).
export default function StageMap({ layout, settings, spot, onPick = null, onRemove = null }) {
  const id = useId().replace(/:/g, '')
  const palette = useMemo(() => paletteFor(settings), [settings])
  const shapes = useMemo(() => drawList(layout, palette), [layout, palette])
  const clips = [...new Map(shapes.filter(s => s.clip).map(s => [s.clip.id, s.clip])).values()]
  const pin = spot && spot.x != null ? spot : null
  const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v)))
  const tap = e => {
    const box = e.currentTarget.getBoundingClientRect()
    onPick({ x: clamp((e.clientX - box.left) * VIEW.w / box.width, VIEW.w), y: clamp((e.clientY - box.top) * VIEW.h / box.height, VIEW.h) })
  }
  const keys = e => {
    const step = e.shiftKey ? 40 : 10
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (move) { e.preventDefault(); onPick(pin ? { x: clamp(pin.x + move[0], VIEW.w), y: clamp(pin.y + move[1], VIEW.h) } : { x: VIEW.cx, y: VIEW.cy }) }
    else if (e.key === 'Enter' && !pin) { e.preventDefault(); onPick({ x: VIEW.cx, y: VIEW.cy }) }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && pin && onRemove) { e.preventDefault(); onRemove() }
  }
  const label = onPick ? `${layout.name} drawing. Tap to drop your pin, or use the arrow keys to move it. ${pin ? 'Pin placed.' : 'No pin yet.'}` : `${layout.name} drawing${pin ? ' with your pin' : ''}`
  return (
    <div data-keep-colour="" style={{ borderRadius: 14, overflow: 'hidden', background: palette.background }}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role={onPick ? 'application' : 'img'} aria-label={label} tabIndex={onPick ? 0 : undefined}
        onClick={onPick ? tap : undefined} onKeyDown={onPick ? keys : undefined} style={{ display: 'block', width: '100%', cursor: onPick ? 'crosshair' : 'default', touchAction: 'manipulation' }}>
        <defs>{clips.map(c => <clipPath key={c.id} id={id + c.id}><path d={c.d} clipRule="evenodd" /></clipPath>)}</defs>
        {shapes.map((s, i) => s.text !== undefined
          ? <text key={i} x={s.x} y={s.y} fill={s.fill} textAnchor="middle" style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 16 }}>{s.text}</text>
          : <path key={i} d={s.d} fill={s.fill || 'none'} stroke={s.stroke} strokeWidth={s.width} clipPath={s.clip ? `url(#${id}${s.clip.id})` : undefined} />)}
        {pin && <circle cx={pin.x} cy={pin.y} r="18" fill={palette.pin} stroke={palette.pinEdge} strokeWidth="5" />}
      </svg>
    </div>
  )
}
