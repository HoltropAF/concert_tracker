import { useState } from 'react'
import { FUN_TOGGLES, setFunPref, systemPrefersReducedMotion, buzz } from '../lib/funPrefs'
import { activeSeasons } from '../lib/seasons'
import { useFunPrefs } from '../hooks/useFunPrefs'
import { searchSettings } from '../lib/settingsIndex'
import { emitFun } from '../lib/funBus'

const ROWS = {
  animations: { label: 'Animations', sub: 'Slides, fades and pops. Turn off for a calm, still app.' },
  haptics: { label: 'Haptics', sub: 'A short buzz on ticks, saves, deletes and rating stars (where the phone allows it).' },
  celebrations: { label: 'Celebrations', sub: 'Confetti and friendly messages for milestones.' },
  mood: { label: 'Mood colours', sub: 'A soft stage-light glow on a show page, taken from the colours of its cover photo. It stays still with Reduce Motion.' },
  seasonal: { label: 'Seasonal touches', sub: 'Small touches through the year: snow in winter, fireworks on New Year, hearts, a bat, an egg, wristbands, and a birthday surprise.' },
}

// * The "Fun & motion" group body. Switches apply at once and are remembered on this
// * device, so they are not part of the Settings Save bar.
export function FunSettings() {
  const { prefs } = useFunPrefs()
  const systemReduced = systemPrefersReducedMotion()
  return (
    <div style={{ background: '#111119', borderRadius: 12, padding: '2px 12px' }}>
      {systemReduced && <p role="note" style={{ margin: '10px 2px 4px', fontSize: 12, lineHeight: 1.5, color: '#e0a35f' }}>Your device has Reduce Motion on, so every effect stays off.</p>}
      {FUN_TOGGLES.map((key, i) => {
        const on = prefs[key]
        return (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, padding: '6px 2px', borderBottom: i < FUN_TOGGLES.length - 1 ? '1px solid #1a1a24' : 'none' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div id={`fun-${key}`} style={{ fontSize: 13, fontWeight: 600, color: '#e2e0ff' }}>{ROWS[key].label}</div>
              <div style={{ fontSize: 11, lineHeight: 1.45, color: '#9491b8' }}>
                {ROWS[key].sub}{key === 'seasonal' && activeSeasons().length === 0 ? ' Nothing in season right now.' : ''}
              </div>
            </div>
            {key === 'seasonal' && <button type="button" onClick={() => emitFun('seasons')} style={{ minHeight: 44, padding: '0 10px', background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: 'var(--accent)', fontSize: 12, cursor: 'pointer', flexShrink: 0 }}>Seasons</button>}
            <button type="button" role="switch" aria-checked={on} aria-labelledby={`fun-${key}`}
              onClick={() => { setFunPref(key, !on); if (!on && key === 'haptics') buzz('tap') }}
              style={{ width: 52, height: 44, flexShrink: 0, background: 'none', border: 0, padding: 0, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
              <span aria-hidden="true" style={{ width: 38, height: 22, borderRadius: 99, background: on ? 'var(--accent)' : '#2a2940', position: 'relative', display: 'block' }}>
                <span style={{ width: 18, height: 18, borderRadius: 99, background: '#fff', position: 'absolute', top: 2, left: 2, transform: on ? 'translateX(16px)' : 'none', transition: 'transform 0.2s ease' }} />
              </span>
            </button>
          </div>
        )
      })}
      <p style={{ margin: '8px 2px 12px', fontSize: 11, color: '#6b6a8f' }}>Saved on this device only. Nothing plays while Reduce Motion is on.</p>
    </div>
  )
}

// * Search box on the Settings home. Picking a result opens its page and group.
export function SettingsSearch({ onPick }) {
  const [query, setQuery] = useState('')
  const results = searchSettings(query)
  return (
    <div role="search" style={{ margin: '0 0 12px' }}>
      <input type="search" aria-label="Search settings" placeholder="Search settings…" value={query} onChange={e => setQuery(e.target.value)}
        style={{ width: '100%', boxSizing: 'border-box', minHeight: 44, background: 'rgba(167,139,250,0.05)', border: '1px solid #2e2e50', borderRadius: 10, color: '#c4c2f0', padding: '8px 12px', fontSize: 16, fontFamily: "'DM Sans', sans-serif" }} />
      {query.trim() !== '' && (
        <div role="status" aria-live="polite" style={{ marginTop: 6 }}>
          {results.length === 0
            ? <div style={{ fontSize: 12, color: '#9491b8', padding: '6px 2px' }}>No settings match “{query.trim()}”.</div>
            : results.map(r => (
              <button key={`${r.page}-${r.label}`} type="button" onClick={() => { setQuery(''); onPick(r) }}
                style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 44, background: 'none', border: 0, borderBottom: '1px solid #1a1a24', color: '#c4c2f0', fontSize: 13, cursor: 'pointer', padding: '6px 2px' }}>
                {r.label}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
