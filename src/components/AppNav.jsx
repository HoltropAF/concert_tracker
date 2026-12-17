import { countdownFor } from '../lib/countdown'
import { barPalette } from '../lib/barPalette'
import { SEASON_INFO } from '../lib/seasons'

const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false }

// * The bottom bar's icons. The ticket is two-tone (a soft filled layer under its lines); the others are
// * rounded lines. The centre button is a compass rose with rings and two dots.
const ICONS = {
  shows: tint => <svg {...svgProps} width="20" height="20"><path d="M3 8h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" fill={tint} /><path d="M10 8v2M10 12v2M10 16v2" /></svg>,
  library: () => <svg {...svgProps} width="20" height="20"><rect x="3" y="4" width="5" height="16" rx="2" /><rect x="10" y="4" width="5" height="16" rx="2" /><path d="m17.5 6 3 .8-3 12.7-2-.5" /></svg>,
  stats: () => <svg {...svgProps} width="20" height="20"><path d="M5 20v-7M12 20V5M19 20v-10" /></svg>,
  you: () => <svg {...svgProps} width="20" height="20"><circle cx="12" cy="8" r="4" /><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5" /></svg>,
}
const STAR = 'M50 8L54.5 39L68 32L61 45.5L92 50L61 54.5L68 68L54.5 61L50 92L45.5 61L32 68L39 54.5L8 50L39 45.5L32 32L45.5 39Z'
const COMPASS = (
  <svg {...svgProps} width="44" height="44">
    <g transform="scale(.24)">
      <circle cx="50" cy="50" r="48" strokeWidth="2.6" strokeDasharray="65 10" strokeDashoffset="-22" />
      <circle cx="50" cy="50" r="27" strokeWidth="2.6" />
      <path d="M50 50L50 8L54.5 39ZM50 50L68 32L61 45.5ZM50 50L92 50L61 54.5ZM50 50L68 68L54.5 61ZM50 50L50 92L45.5 61ZM50 50L32 68L39 54.5ZM50 50L8 50L39 45.5ZM50 50L32 32L45.5 39Z" fill="currentColor" stroke="none" />
      <path d={STAR} strokeWidth="2.2" />
      <path d="M50 50L50 8M50 50L68 32M50 50L92 50M50 50L68 68M50 50L50 92M50 50L32 68M50 50L8 50M50 50L32 32" strokeWidth="1.4" />
      <circle cx="16" cy="18" r="5" fill="currentColor" stroke="none" />
      <circle cx="84" cy="82" r="5" fill="currentColor" stroke="none" />
    </g>
  </svg>
)

// Holding the compass is a little secret (see onHold). The press is kept outside the component,
// because the bar is rebuilt while the app re-renders.
const HOLD_MS = 600
const press = { timer: 0, done: false, stop: null }
function startPress(event, onHold, spin) {
  press.stop?.()
  press.done = false
  if (!onHold || event.button > 0) return
  const button = event.currentTarget, x = event.clientX, y = event.clientY
  const stop = () => {
    clearTimeout(press.timer)
    button.removeAttribute('data-held')
    for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, stop)
    window.removeEventListener('pointermove', moved)
    press.stop = null
  }
  const moved = e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) stop() }
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, stop)
  window.addEventListener('pointermove', moved)
  if (spin) button.setAttribute('data-held', '')
  press.stop = stop
  press.timer = setTimeout(() => { press.done = true; stop(); onHold() }, HOLD_MS)
}

// * Shows | Library | compass (Home: the overview) | Stats | You, each with a small word under it. All colours
// * come from the chosen accent, colour theme and light mode (see lib/barPalette).
export function BottomBar({ active, colours, onShows, onLibrary, onStats, onYou, youDot = false, onHome, onHold = null, spin = false }) {
  const c = colours || barPalette()
  const item = (id, label, word, onClick) => (
    <button key={id} type="button" aria-label={label} title={label} aria-current={active === id ? 'page' : undefined} onClick={onClick}
      style={{ flex: '1 1 0', minWidth: 0, minHeight: 48, position: 'relative', background: 'none', border: 0, padding: '0 1px', cursor: 'pointer', display: 'grid', justifyItems: 'center', alignContent: 'end', gap: 3, color: active === id ? c.on : c.ic, fontFamily: "'DM Mono', monospace", fontSize: '0.6875rem', lineHeight: 1.25, fontWeight: active === id ? 700 : 400 }}>
      {ICONS[id](c.tint)}
      <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{word}</span>
      {id === 'you' && youDot && <span aria-hidden="true" style={{ position: 'absolute', top: 0, left: 'calc(50% + 10px)', width: 8, height: 8, borderRadius: '50%', background: '#f472b6' }} />}
    </button>
  )
  return (
    <nav aria-label="Main navigation" data-bottom-nav="" style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'flex-end', background: c.bar, borderTop: `1px solid ${c.line}`, padding: '8px 2px calc(8px + env(safe-area-inset-bottom, 0px))' }}>
      {item('shows', 'Shows', 'Shows', onShows)}
      {item('library', 'Library: artists, songs, venues and friends', 'Library', onLibrary)}
      <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
        <button type="button" aria-label="Home: all the music" title="Home" aria-current={active === 'home' ? 'page' : undefined} className="st-compass"
          onClick={() => { if (press.done) { press.done = false; return } onHome?.() }}
          onPointerDown={e => startPress(e, onHold, spin)} onKeyDown={() => { press.done = false }} onContextMenu={e => e.preventDefault()}
          style={{ touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', width: 56, height: 56, flexShrink: 0, marginTop: -30, borderRadius: '50%', boxSizing: 'border-box', display: 'grid', placeItems: 'center', padding: 0, cursor: 'pointer', background: c.btn, color: c.compass, border: `4px solid ${c.bar}`, boxShadow: active === 'home' ? `0 0 0 3px ${c.on}, 0 0 0 6px ${c.tint}` : `0 0 0 2px ${c.line}` }}>
          {COMPASS}
        </button>
        <span aria-hidden="true" style={{ fontFamily: "'DM Mono', monospace", fontSize: '0.6875rem', lineHeight: 1.25, color: active === 'home' ? c.on : c.ic, fontWeight: active === 'home' ? 700 : 400 }}>Home</span>
      </div>
      {item('stats', 'Stats', 'Stats', onStats)}
      {item('you', 'You: profile, settings and data', 'You', onYou)}
    </nav>
  )
}

// * Segmented control used for the Library (Artists, Songs, Venues, Friends) and the
// * Stats hub (Summary, Charts, Year).
export function SegmentBar({ items, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} style={{ display: 'flex', gap: 3, background: '#0c0c14', border: '1px solid #1f1f35', borderRadius: 12, padding: 3, margin: '0 0 10px' }}>
      {items.map(it => (
        <button key={it.id} type="button" role="tab" aria-selected={value === it.id} onClick={() => onChange(it.id)}
          style={{ flex: '1 1 0', minWidth: 0, minHeight: 40, padding: '4px 2px', border: 0, borderRadius: 9, cursor: 'pointer', background: value === it.id ? '#2a2450' : 'none', color: value === it.id ? '#fff' : '#9491b8', whiteSpace: 'nowrap', fontSize: 'clamp(10.5px, 3.3vw, 12px)', fontFamily: "'DM Mono', monospace", fontWeight: value === it.id ? 700 : 400, overflowWrap: 'anywhere' }}>{it.label}</button>
      ))}
    </div>
  )
}

// * The You page's tabs, in the style of myrecipes Settings. Scrolls sideways when text is large.
export function YouTabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" aria-label="You" style={{ display: 'flex', gap: 3, overflowX: 'auto', borderBottom: '1px solid #3a3466', margin: '4px 0 12px', scrollbarWidth: 'none' }}>
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          style={{ flex: '1 0 auto', minHeight: 40, padding: '0 7px', borderStyle: 'solid', borderWidth: '1px 1px 0', borderColor: value === t.id ? '#3a3466' : 'transparent', borderRadius: '8px 8px 0 0', cursor: 'pointer', background: value === t.id ? '#13131f' : '#241f44', color: value === t.id ? 'var(--accent-strong)' : '#c4c2f0', fontSize: 12, fontWeight: value === t.id ? 700 : 400, marginBottom: -1, whiteSpace: 'nowrap' }}>{t.label}</button>
      ))}
    </div>
  )
}

// * One quiet line on Shows: how many, and what is next (tap it to open that show).
export function QuietLine({ count, next, onNext, children }) {
  const c = next ? countdownFor(next) : null
  const soon = c && c.kind !== 'past'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 34, fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--text-muted)' }}>
      <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <b style={{ color: 'var(--accent)' }}>{count}</b> {count === 1 ? 'show' : 'shows'}
        {soon && <> · <button type="button" onClick={onNext} style={{ background: 'none', border: 0, padding: '10px 0', margin: '-10px 0', font: 'inherit', color: c.glow ? '#facc15' : '#c4c2f0', fontWeight: c.glow ? 700 : 400, cursor: 'pointer', textAlign: 'left' }}>{c.glow ? 'Tonight' : `next ${c.text}`}: {next.artist}</button></>}
      </div>
      {children}
    </div>
  )
}

export { SEASON_INFO }
