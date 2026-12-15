import { useEffect, useMemo, useRef, useState } from 'react'
import ModalOverlay from './ModalOverlay'
import { BADGE_GROUPS, closestToUnlocking, filterBadges, cleanShowcase, tierNamesFor } from '../lib/badges'
import { drawBadgeImage, shareCanvas, TIER_COLOURS } from '../lib/shareImage'
import { freshBadgeKeys } from '../hooks/useBadges'

const ringOf = b => TIER_COLOURS[b.tier] || (b.earned ? 'var(--accent)' : '#3a3a52')
const card = { background: '#17172a', border: '1px solid #2a2750', borderRadius: 14, padding: '12px 14px', marginBottom: 12 }
const muted = { color: '#9491b8', fontSize: 12, lineHeight: 1.45 }
const h3 = { margin: '0 0 8px', fontFamily: "'Syne', sans-serif", fontSize: 15, color: '#e2e0ff' }
const chip = on => ({ flex: '0 0 auto', minHeight: 36, padding: '0 12px', borderRadius: 99, border: `1px solid ${on ? 'var(--accent)' : '#2e2e50'}`, background: on ? 'var(--accent)' : 'none', color: on ? '#0c0c14' : '#c4c2f0', fontSize: 12, fontWeight: on ? 700 : 400, cursor: 'pointer', whiteSpace: 'nowrap' })

function Medal({ badge, size = 56 }) {
  const hidden = badge.secret && !badge.earned
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, fontSize: size * 0.46, border: `${Math.max(3, size / 16)}px solid ${ringOf(badge)}`, background: badge.earned ? '#232038' : '#14131c' }}>
      <span style={{ filter: badge.earned ? 'none' : 'brightness(0) invert(0.4)', opacity: badge.earned ? 1 : 0.55 }}>{hidden ? '?' : badge.icon}</span>
    </span>
  )
}

const bar = (fraction, label) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)} style={{ height: 8, borderRadius: 99, background: '#26233d', overflow: 'hidden' }}>
    <div style={{ height: '100%', width: `${Math.round(fraction * 100)}%`, background: 'var(--accent)', borderRadius: 99 }} />
  </div>
)

function Tile({ badge, pop, onOpen }) {
  const hidden = badge.secret && !badge.earned
  const status = badge.earned ? (badge.tier === 'earned' ? 'Earned' : badge.tier[0].toUpperCase() + badge.tier.slice(1)) : 'Locked'
  return (
    <li style={{ listStyle: 'none', minWidth: 0 }}>
      <button type="button" onClick={onOpen} className={pop ? 'badge-pop' : undefined} style={{ width: '100%', minHeight: 132, padding: '12px 8px 10px', textAlign: 'center', background: '#17172a', border: `1px solid ${badge.earned ? ringOf(badge) : '#2a2750'}`, borderRadius: 14, cursor: 'pointer', color: '#c4c2f0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <Medal badge={badge} />
        <span style={{ fontSize: 13, fontWeight: 700, color: '#e2e0ff', overflowWrap: 'anywhere' }}>{hidden ? '???' : badge.name}</span>
        <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: badge.earned ? '#e2e0ff' : '#9491b8' }}>{hidden ? 'Secret' : status}</span>
        {!hidden && badge.next != null && badge.value > 0 && <span style={{ fontSize: 11, color: '#9491b8' }}>{badge.value} of {badge.next}{badge.unit ? ` ${badge.unit}` : ''}</span>}
      </button>
    </li>
  )
}

function Detail({ badge, pinned, canPin, onPin, onShare, onClose }) {
  const hidden = badge.secret && !badge.earned
  const names = tierNamesFor(badge.tiers.length)
  return (
    <ModalOverlay label={hidden ? 'Secret badge' : badge.name} onDismiss={onClose} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', background: '#000000b0' }}>
      <div style={{ width: '100%', boxSizing: 'border-box', maxHeight: '86vh', overflowY: 'auto', background: '#17172a', borderRadius: '18px 18px 0 0', padding: '18px 18px 26px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Medal badge={badge} size={72} />
          <div style={{ minWidth: 0 }}>
            <h2 data-initial-focus="" tabIndex={-1} style={{ margin: 0, fontFamily: "'Syne', sans-serif", fontSize: 20, color: '#e2e0ff', overflowWrap: 'anywhere' }}>{hidden ? 'Secret badge' : badge.name}</h2>
            <div style={{ ...muted, fontFamily: "'DM Mono', monospace" }}>{badge.rarityLabel} · {BADGE_GROUPS.find(g => g.id === badge.group)?.label}</div>
          </div>
        </div>
        <p style={{ ...muted, fontSize: 13, margin: '12px 0' }}>{hidden ? 'This one is hidden. Keep using the app and it may show up on its own.' : `Earn it by ${badge.hint}.`}</p>
        {!hidden && badge.tiers.length > 1 && (
          <ul style={{ listStyle: 'none', margin: '0 0 12px', padding: 0, display: 'grid', gap: 6 }}>
            {badge.tiers.map((t, i) => (
              <li key={t} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: i < badge.levels ? '#e2e0ff' : '#9491b8' }}>
                <span>{i < badge.levels ? '✓' : '○'} {names[i][0].toUpperCase() + names[i].slice(1)}</span><span>{t} {badge.unit || ''}</span>
              </li>
            ))}
          </ul>
        )}
        {!hidden && badge.next != null && <div style={{ marginBottom: 12 }}>{bar(badge.progress, `Progress to the next level of ${badge.name}`)}<div style={{ ...muted, marginTop: 4 }}>{badge.value} of {badge.next}{badge.unit ? ` ${badge.unit}` : ''}</div></div>}
        {badge.earned && <div style={{ ...muted, marginBottom: 12 }}>{badge.xp} XP earned from this badge.</div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {badge.earned && <button type="button" onClick={onShare} style={{ flex: '1 1 140px', minHeight: 44, borderRadius: 10, border: 0, background: 'var(--accent)', color: '#0c0c14', fontWeight: 700, cursor: 'pointer' }}>Share badge</button>}
          {badge.earned && <button type="button" onClick={onPin} disabled={!pinned && !canPin} style={{ flex: '1 1 140px', minHeight: 44, borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#c4c2f0', cursor: pinned || canPin ? 'pointer' : 'default', opacity: pinned || canPin ? 1 : 0.5 }}>{pinned ? 'Unpin from showcase' : canPin ? 'Pin to showcase' : 'Showcase is full'}</button>}
          <button type="button" onClick={onClose} style={{ flex: '1 1 100px', minHeight: 44, borderRadius: 10, border: '1px solid #2e2e50', background: 'none', color: '#9491b8', cursor: 'pointer' }}>Close</button>
        </div>
      </div>
    </ModalOverlay>
  )
}

// * Slim card for places that only want the headline (level and count).
export function BadgesCard({ badges, onOpen }) {
  return (
    <button type="button" onClick={onOpen} style={{ ...card, display: 'block', width: '100%', boxSizing: 'border-box', textAlign: 'left', minHeight: 44, cursor: 'pointer', color: '#c4c2f0' }}>
      <strong style={{ fontFamily: "'Syne', sans-serif", color: '#e2e0ff' }}>Level {badges.level.level} · {badges.level.title}</strong> <span style={muted}>{badges.earned} of {badges.total} badges</span>
    </button>
  )
}

// * The full Badges page: level, showcase, what is closest to unlocking, then every badge
// * by category with search and filters. Locked secret badges only ever show "???".
export default function BadgesView({ badges, onBack, embedded = false, showcase = [], onPin = () => {}, onNotify = () => {} }) {
  const heading = useRef(null)
  const [fresh] = useState(() => new Set(freshBadgeKeys))
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [group, setGroup] = useState('all')
  const [sheet, setSheet] = useState(null)
  useEffect(() => { freshBadgeKeys.clear(); if (!embedded) heading.current?.focus({ preventScroll: true }) }, [embedded])
  const justUnlocked = badge => [...fresh].some(k => k.startsWith(`${badge.id}:`))
  const pinned = useMemo(() => cleanShowcase(showcase, badges.list), [showcase, badges.list])
  const shown = useMemo(() => filterBadges(badges.list, { query, status, group }), [badges.list, query, status, group])
  const close = closestToUnlocking(badges.list, 3)
  const byId = id => badges.list.find(b => b.id === id)
  const togglePin = badge => onPin(pinned.includes(badge.id) ? pinned.filter(id => id !== badge.id) : [...pinned, badge.id].slice(0, 3))
  const share = async badge => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#a78bfa'
    const result = await shareCanvas(drawBadgeImage(badge, accent), `settracker-${badge.id}.png`, badge.name)
    if (result === 'downloaded') onNotify('Image downloaded')
    else if (result === 'failed') onNotify('Could not create image', 'error')
  }
  const lv = badges.level
  return (
    <div style={{ padding: '4px 0 40px' }}>
      {!embedded && <button type="button" onClick={onBack} style={{ minHeight: 44, background: 'none', border: 0, padding: '0 8px 0 0', color: 'var(--accent)', fontSize: 13, cursor: 'pointer' }}><span aria-hidden="true">←</span> Back</button>}
      <h2 ref={heading} tabIndex={-1} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>Badges</h2>

      <section aria-label="Your level" style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
          <strong style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, color: '#e2e0ff' }}>Level {lv.level} · {lv.title}</strong>
          <span style={{ ...muted, fontFamily: "'DM Mono', monospace" }}>{badges.earned}/{badges.total}</span>
        </div>
        <div style={{ margin: '8px 0 4px' }}>{bar(lv.fraction, 'Progress to the next level')}</div>
        <div style={muted}>{lv.into} of {lv.needed} XP to level {lv.level + 1}. Badges come from your shows, so they come back after a restore.</div>
      </section>

      <section aria-label="Showcase" style={card}>
        <h3 style={h3}>Showcase</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {[0, 1, 2].map(i => {
            const b = byId(pinned[i])
            return b
              ? <button key={i} type="button" onClick={() => setSheet(b)} style={{ minHeight: 96, padding: 8, borderRadius: 12, border: `1px solid ${ringOf(b)}`, background: '#232038', color: '#e2e0ff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 12 }}><Medal badge={b} size={44} /><span style={{ overflowWrap: 'anywhere' }}>{b.name}</span></button>
              : <div key={i} style={{ minHeight: 96, borderRadius: 12, border: '1px dashed #3a3a52', display: 'grid', placeItems: 'center', padding: 8, textAlign: 'center', ...muted }}>Pin a badge you love</div>
          })}
        </div>
        <div style={{ ...muted, marginTop: 6 }}>Open an earned badge and choose Pin to showcase (up to 3).</div>
      </section>

      {close.length > 0 && (
        <section aria-label="Closest to unlocking" style={card}>
          <h3 style={h3}>Closest to unlocking</h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
            {close.map(b => (
              <li key={b.id}>
                <button type="button" onClick={() => setSheet(b)} style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', color: '#c4c2f0', display: 'grid', gridTemplateColumns: '44px minmax(0,1fr)', gap: 10, alignItems: 'center' }}>
                  <Medal badge={b} size={44} />
                  <span><span style={{ display: 'block', fontSize: 13, color: '#e2e0ff', fontWeight: 600 }}>{b.name}</span>{bar(b.progress, `${b.name} progress`)}<span style={muted}>{b.value} of {b.next}{b.unit ? ` ${b.unit}` : ''}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div role="search" style={{ marginBottom: 8 }}>
        <input type="search" aria-label="Search badges" placeholder="Search badges…" value={query} onChange={e => setQuery(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', minHeight: 44, background: '#13131f', border: '1px solid #2e2e50', borderRadius: 10, color: '#c4c2f0', padding: '8px 12px', fontSize: 16 }} />
      </div>
      <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6, margin: '0 0 8px' }}>
        {[['all', 'All'], ['earned', 'Earned'], ['locked', 'Locked']].map(([id, label]) => <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)} style={chip(status === id)}>{label}</button>)}
      </div>
      <div role="group" aria-label="Category" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '0 0 14px', paddingBottom: 4, scrollbarWidth: 'none' }}>
        <button type="button" aria-pressed={group === 'all'} onClick={() => setGroup('all')} style={chip(group === 'all')}>All categories</button>
        {BADGE_GROUPS.map(g => <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} style={chip(group === g.id)}>{g.label}</button>)}
      </div>

      <p role="status" style={{ ...muted, margin: '0 0 10px' }}>{shown.length === 0 ? 'No badges match.' : `${shown.length} badge${shown.length === 1 ? '' : 's'}`}</p>
      {BADGE_GROUPS.map(g => {
        const items = shown.filter(b => b.group === g.id)
        if (items.length === 0) return null
        const all = badges.list.filter(b => b.group === g.id)
        return (
          <section key={g.id} aria-labelledby={`badge-group-${g.id}`} style={{ marginBottom: 18 }}>
            <h3 id={`badge-group-${g.id}`} style={{ margin: '0 0 8px', fontSize: 12, fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9491b8', fontWeight: 400 }}>{g.label} · {all.filter(b => b.earned).length}/{all.length}</h3>
            <ul style={{ margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(124px, 1fr))', gap: 8 }}>
              {items.map(b => <Tile key={b.id} badge={b} pop={justUnlocked(b)} onOpen={() => setSheet(b)} />)}
            </ul>
          </section>
        )
      })}
      {sheet && (() => { const b = byId(sheet.id) || sheet; return <Detail badge={b} pinned={pinned.includes(b.id)} canPin={pinned.length < 3} onPin={() => togglePin(b)} onShare={() => share(b)} onClose={() => setSheet(null)} /> })()}
    </div>
  )
}
