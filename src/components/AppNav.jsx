import { useRef, useState } from 'react'
import { countdownFor } from '../lib/countdown'
import { SEASON_INFO } from '../lib/seasons'

const svgProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false }

// * Centre button icons. The raised button opens "Add a show"; it is deliberately not a plus.
export const CENTRE_ICONS = {
  spark: <svg {...svgProps} width="28" height="28" strokeWidth="2"><path d="M9 18V6l8-2v11" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="14.5" cy="15" r="2.5" /><path d="M19 3l.7 1.8 1.8.7-1.8.7L19 8l-.7-1.8-1.8-.7 1.8-.7z" /></svg>,
  ticket: <svg {...svgProps} width="28" height="28" strokeWidth="2"><path d="M3 8h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" /><path d="M15 8v10" strokeDasharray="2 2" /></svg>,
  mic: <svg {...svgProps} width="28" height="28" strokeWidth="2"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /></svg>,
  pick: <svg {...svgProps} width="28" height="28" strokeWidth="2"><path d="M12 3c4.2 0 7 2 7 6 0 5-4 11.5-7 12.5C9 20.5 5 14 5 9c0-4 2.8-6 7-6z" /><path d="M9 9.5c1-1 5-1 6 0" /></svg>,
}

const ICONS = {
  shows: <svg {...svgProps} width="24" height="24"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5z" /><path d="M9 7v10" strokeDasharray="2.5 2.5" /></svg>,
  library: <svg {...svgProps} width="24" height="24"><path d="M4 5h4v14H4zM10 5h4v14h-4z" /><path d="M16 7l4 1-3 11-4-1z" /></svg>,
  stats: <svg {...svgProps} width="24" height="24"><path d="M5 20V11M12 20V4M19 20v-6" /></svg>,
  you: <svg {...svgProps} width="24" height="24"><circle cx="12" cy="8" r="4" /><path d="M5 21c0-4 3-6 7-6s7 2 7 6" /></svg>,
}

// * Icons-only bottom bar: Shows | Library | centre | Stats | You. Names live in
// * aria-labels and a title, and a long press shows the name for a moment.
export function BottomBar({ active, onShows, onLibrary, onAdd, onStats, onYou, centreIcon = 'spark', youDot = false }) {
  const [hint, setHint] = useState(null)
  const timer = useRef(null)
  const press = label => { clearTimeout(timer.current); timer.current = setTimeout(() => { setHint(label); timer.current = setTimeout(() => setHint(null), 1400) }, 450) }
  const release = () => { if (timer.current && !hint) clearTimeout(timer.current) }
  const item = (id, label, icon, onClick) => (
    <button key={id} type="button" aria-label={label} title={label} aria-current={active === id ? 'page' : undefined} onClick={onClick}
      onPointerDown={() => press(label)} onPointerUp={release} onPointerLeave={release} onContextMenu={e => e.preventDefault()}
      style={{ flex: 1, position: 'relative', background: 'none', border: 0, cursor: 'pointer', minHeight: 56, minWidth: 0, display: 'grid', placeItems: 'center', color: active === id ? 'var(--accent-strong)' : '#aaa8c7' }}>
      {icon}
      {active === id && <span aria-hidden="true" style={{ position: 'absolute', bottom: 6, width: 16, height: 3, borderRadius: 2, background: 'var(--accent)' }} />}
      {id === 'you' && youDot && <span aria-hidden="true" style={{ position: 'absolute', top: 12, left: 'calc(50% + 8px)', width: 8, height: 8, borderRadius: '50%', background: '#f472b6' }} />}
    </button>
  )
  return (
    <nav aria-label="Main navigation" data-bottom-nav="" style={{ position: 'relative', flexShrink: 0, background: '#0c0c14', borderTop: '1px solid #0d1a14', display: 'flex', alignItems: 'stretch', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {item('shows', 'Shows', ICONS.shows, onShows)}
      {item('library', 'Library: artists, songs, venues and friends', ICONS.library, onLibrary)}
      <button type="button" aria-label="Add a show" title="Add a show" onClick={onAdd}
        onPointerDown={() => press('Add a show')} onPointerUp={release} onPointerLeave={release} onContextMenu={e => e.preventDefault()}
        style={{ flex: 1, background: 'none', border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', minWidth: 0 }}>
        <span style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--accent)', color: '#0c0c14', display: 'grid', placeItems: 'center', marginTop: -26, border: '4px solid #0c0c14', boxShadow: '0 6px 16px color-mix(in srgb, var(--accent) 40%, transparent)' }}>{CENTRE_ICONS[centreIcon] || CENTRE_ICONS.spark}</span>
      </button>
      {item('stats', 'Stats', ICONS.stats, onStats)}
      {item('you', 'You: profile, settings, badges and data', ICONS.you, onYou)}
      {hint && <span role="status" style={{ position: 'absolute', bottom: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)', background: '#1d1a36', border: '1px solid #3a3466', color: '#e2e0ff', borderRadius: 8, padding: '5px 10px', fontSize: 12, whiteSpace: 'nowrap', pointerEvents: 'none' }}>{hint.split(':')[0]}</span>}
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
          style={{ flex: '1 1 0', minWidth: 0, minHeight: 40, padding: '4px 2px', border: 0, borderRadius: 9, cursor: 'pointer', background: value === it.id ? '#2a2450' : 'none', color: value === it.id ? '#fff' : '#9491b8', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: value === it.id ? 700 : 400, overflowWrap: 'anywhere' }}>{it.label}</button>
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
          style={{ flex: '1 0 auto', minHeight: 40, padding: '0 7px', border: value === t.id ? '1px solid #3a3466' : '1px solid transparent', borderBottom: 0, borderRadius: '8px 8px 0 0', cursor: 'pointer', background: value === t.id ? '#13131f' : '#241f44', color: value === t.id ? 'var(--accent-strong)' : '#c4c2f0', fontSize: 12, fontWeight: value === t.id ? 700 : 400, marginBottom: -1, whiteSpace: 'nowrap' }}>{t.label}</button>
      ))}
    </div>
  )
}

// * One slim line under the title on every main screen: next-show countdown, badge
// * progress and the season that is on right now. Each part opens its detail.
export function InfoStrip({ next, badges, season, onNext, onBadges, onSeason }) {
  const c = next ? countdownFor(next) : null
  const part = { background: 'none', border: 0, padding: '0 4px', minHeight: 34, cursor: 'pointer', color: '#c4c2f0', font: "11px 'DM Mono', monospace", whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }
  if (!c && !badges && !season) return null
  return (
    <div role="group" aria-label="At a glance" style={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 34, margin: '0 0 8px', padding: '0 6px', background: '#17172a', border: '1px solid #2a2750', borderRadius: 99, overflow: 'hidden' }}>
      {c && c.kind !== 'past' && <button type="button" onClick={onNext} style={{ ...part, flex: '1 1 auto', textAlign: 'left', color: c.glow ? '#facc15' : '#c4c2f0', fontWeight: c.glow ? 700 : 400 }}>{c.glow ? 'Tonight' : c.text.replace('in ', '')}: {next.artist}</button>}
      {badges && <button type="button" onClick={onBadges} style={{ ...part, flex: '0 0 auto' }}><span aria-hidden="true">🏅</span> {badges.earned}/{badges.total}<span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> badges earned</span></button>}
      {season && <button type="button" onClick={onSeason} style={{ ...part, flex: '0 0 auto' }}><span aria-hidden="true">{season.icon}</span> {season.label}</button>}
    </div>
  )
}

export { SEASON_INFO }
