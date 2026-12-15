import { useEffect, useRef, useState } from 'react'
import { BADGE_GROUPS, nextUp, TIER_NAMES } from '../lib/badges'
import { freshBadgeKeys } from '../hooks/useBadges'

const RING = { bronze: '#cd7f32', silver: '#c0c4d6', gold: '#facc15', earned: '#a78bfa' }
const tierLabel = tier => tier === 'earned' ? 'Earned' : tier ? tier[0].toUpperCase() + tier.slice(1) : 'Locked'

// * Compact card for the top of Stats > Summary: progress and the closest next badge.
export function BadgesCard({ badges, onOpen }) {
  const next = nextUp(badges.list)
  return (
    <button type="button" onClick={onOpen} style={{ display: 'block', width: '100%', boxSizing: 'border-box', textAlign: 'left', minHeight: 44, marginBottom: 12, padding: '10px 12px', background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, color: '#c4c2f0', cursor: 'pointer' }}>
      <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#e2e0ff' }}><span aria-hidden="true">🏅 </span>Badges</span>
        <span style={{ fontSize: 12, fontFamily: "'DM Mono', monospace", color: '#9491b8' }}>{badges.earned} of {badges.total}</span>
      </span>
      <span aria-hidden="true" style={{ display: 'block', height: 6, borderRadius: 99, background: '#1f1f35', margin: '8px 0 6px', overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: `${Math.round((badges.earned / badges.total) * 100)}%`, background: 'var(--accent)' }} />
      </span>
      <span style={{ display: 'block', fontSize: 11, lineHeight: 1.5, color: '#9491b8' }}>
        {next ? `Next up: ${next.name}, ${next.value} of ${next.next}${next.unit ? ` ${next.unit}` : ''}. ` : ''}See all badges →
      </span>
    </button>
  )
}

function Tile({ badge, pop }) {
  const color = RING[badge.tier] || '#2e2e4a'
  const status = tierLabel(badge.tier)
  return (
    <li className={pop ? 'badge-pop' : undefined} style={{ listStyle: 'none', minWidth: 0, padding: '12px 8px 10px', textAlign: 'center', background: '#13131f', border: `1px solid ${badge.earned ? color : '#1f1f35'}`, borderRadius: 12 }}>
      <div aria-hidden="true" style={{ width: 56, height: 56, margin: '0 auto 8px', borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 26, border: `3px solid ${color}`, background: badge.earned ? '#1a1a30' : '#0c0c14' }}>
        <span style={{ filter: badge.earned ? 'none' : 'brightness(0) invert(0.4)', opacity: badge.earned ? 1 : 0.55 }}>{badge.icon}</span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#e2e0ff', overflowWrap: 'anywhere' }}>{badge.name}</div>
      <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: badge.earned ? color : '#9491b8', margin: '2px 0' }}>{status}</div>
      {badge.next != null && badge.value > 0 && <div style={{ fontSize: 11, color: '#9491b8' }}>{badge.value} of {badge.next}{badge.unit ? ` ${badge.unit}` : ''}</div>}
      {!badge.earned && <div style={{ fontSize: 11, lineHeight: 1.45, color: '#9491b8' }}>Earn it by {badge.hint}.</div>}
      {badge.earned && badge.next != null && <div style={{ fontSize: 11, lineHeight: 1.45, color: '#9491b8' }}>Next: {TIER_NAMES[badge.levels]} at {badge.next}.</div>}
    </li>
  )
}

// * The full list, grouped. Locked badges are silhouettes with a hint on how to earn them.
export default function BadgesView({ badges, onBack, embedded = false }) {
  const heading = useRef(null)
  const [fresh] = useState(() => new Set(freshBadgeKeys))
  useEffect(() => { freshBadgeKeys.clear(); heading.current?.focus({ preventScroll: true }) }, [])
  const justUnlocked = badge => [...fresh].some(k => k.startsWith(`${badge.id}:`))
  return (
    <div style={{ padding: '4px 0 40px' }}>
      {!embedded && <button type="button" onClick={onBack} style={{ minHeight: 44, background: 'none', border: 0, padding: '0 8px 0 0', color: 'var(--accent)', fontSize: 13, cursor: 'pointer' }}><span aria-hidden="true">←</span> Back to Stats</button>}
      <h2 ref={heading} tabIndex={-1} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>Badges</h2>
      <p role="status" style={{ margin: '0 0 8px', fontSize: 12, color: '#9491b8' }}>{badges.earned} of {badges.total} earned. Badges come from your shows; nothing is lost when you restore a backup.</p>
      <div role="progressbar" aria-label="Badges earned" aria-valuemin={0} aria-valuemax={badges.total} aria-valuenow={badges.earned} style={{ height: 6, borderRadius: 99, background: '#1f1f35', marginBottom: 16, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.round((badges.earned / badges.total) * 100)}%`, background: 'var(--accent)' }} />
      </div>
      {BADGE_GROUPS.map(group => {
        const items = badges.list.filter(b => b.group === group.id)
        if (items.length === 0) return null
        return (
          <section key={group.id} aria-labelledby={`badge-group-${group.id}`} style={{ marginBottom: 18 }}>
            <h3 id={`badge-group-${group.id}`} style={{ margin: '0 0 8px', fontSize: 12, fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9491b8', fontWeight: 400 }}>{group.label}</h3>
            <ul style={{ margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 8 }}>
              {items.map(b => <Tile key={b.id} badge={b} pop={justUnlocked(b)} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
