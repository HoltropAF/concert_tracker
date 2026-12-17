import { useEffect, useMemo, useRef, useState } from 'react'
import ModalOverlay from './ModalOverlay'
import NoteBurst from './NoteBurst'
import { DIALOG_SCRIM, DIALOG_CARD } from './Dialog'
import { BADGE_GROUPS, LEVEL_TITLES, closestToUnlocking, filterBadges, cleanShowcase, tierNamesFor } from '../lib/badges'
import { drawBadgeImage, shareCanvas, TIER_COLOURS } from '../lib/shareImage'
import { freshBadgeKeys } from '../hooks/useBadges'

const ringOf = b => TIER_COLOURS[b.tier] || (b.earned ? 'var(--accent)' : '#3a3a52')
const card = { background: '#17172a', border: '1px solid #2a2750', borderRadius: 14, padding: '12px 14px', marginBottom: 12 }
const muted = { color: '#9491b8', fontSize: 12, lineHeight: 1.45 }
const h3 = { margin: '0 0 8px', fontFamily: "'Syne', sans-serif", fontSize: 15, color: '#e2e0ff' }

function Medal({ badge, size = 56 }) {
  const hidden = badge.secret && !badge.earned
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, fontSize: size * 0.46, position: 'relative', border: `${Math.max(3, size / 16)}px solid ${TIER_COLOURS[badge.tier] ? 'transparent' : ringOf(badge)}`, background: badge.earned ? '#232038' : '#14131c' }}>
      {TIER_COLOURS[badge.tier] && <span data-keep-colour="" style={{ position: 'absolute', inset: -Math.max(3, size / 16), borderRadius: '50%', border: `${Math.max(3, size / 16)}px solid ${TIER_COLOURS[badge.tier]}` }} />}
      <span style={{ filter: badge.earned ? 'none' : 'brightness(0) invert(0.4)', opacity: badge.earned ? 1 : 0.55 }}>{hidden ? '?' : badge.icon}</span>
    </span>
  )
}

const bar = (fraction, label) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)} style={{ height: 8, borderRadius: 99, background: '#26233d', overflow: 'hidden' }}>
    <div style={{ height: '100%', width: `${Math.round(fraction * 100)}%`, background: 'var(--accent)', borderRadius: 99 }} />
  </div>
)

// * A round badge sticker: the rim shows the tier, or how far along you are.
function Sticker({ badge, size, progress = null }) {
  const round = 2 * Math.PI * 28
  return (
    <span className="st-sticker" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 62 62">
        <circle cx="31" cy="31" r="28" fill="#15131f" stroke={progress !== null ? '#2e2a4d' : TIER_COLOURS[badge.tier] ? 'none' : ringOf(badge)} strokeWidth="5" />
        {progress > 0 && <circle cx="31" cy="31" r="28" fill="none" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${round * Math.min(1, progress)} ${round}`} transform="rotate(-90 31 31)" />}
      </svg>
      {progress === null && TIER_COLOURS[badge.tier] && <svg viewBox="0 0 62 62" data-keep-colour=""><circle cx="31" cy="31" r="28" fill="none" stroke={TIER_COLOURS[badge.tier]} strokeWidth="5" /></svg>}
      <span data-keep-colour="" className={progress !== null && !badge.earned ? 'st-sticker__faded' : undefined} style={{ fontSize: size * 0.4 }}>{badge.icon}</span>
    </span>
  )
}

function Tile({ badge, pop, onOpen }) {
  const hidden = badge.secret && !badge.earned
  const status = badge.earned ? (badge.tier === 'earned' ? 'Earned' : badge.tier[0].toUpperCase() + badge.tier.slice(1)) : 'Locked'
  return (
    <li style={{ listStyle: 'none', minWidth: 0 }}>
      <button type="button" onClick={onOpen} className={pop ? 'badge-pop' : undefined} style={{ width: '100%', minHeight: 124, padding: '10px 4px 8px', textAlign: 'center', background: '#17172a', border: `1px solid ${badge.earned ? '#4a4470' : '#2a2750'}`, borderRadius: 14, cursor: 'pointer', color: '#c4c2f0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <Medal badge={badge} />
        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#e2e0ff', overflowWrap: 'anywhere' }}>{hidden ? '???' : badge.name}</span>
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
    <ModalOverlay label={hidden ? 'Secret badge' : badge.name} onDismiss={onClose} style={DIALOG_SCRIM}>
      <div style={DIALOG_CARD}>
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

// * The full Badges page: level, showcase, what is closest to unlocking, then every badge
// * by category with search and filters. Locked secret badges only ever show "???".
export default function BadgesView({ badges, embedded = false, showcase = [], onPin = () => {}, onNotify = () => {}, useBack = () => {}, onFull = () => {} }) {
  const heading = useRef(null)
  const [fresh] = useState(() => new Set(freshBadgeKeys))
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [group, setGroup] = useState('all')
  const [sheet, setSheet] = useState(null)
  const [all, setAll] = useState(false)
  const [picking, setPicking] = useState(false)
  const [info, setInfo] = useState(false)
  const [categories, setCategories] = useState(false)
  const [burst, setBurst] = useState(0)
  useBack(() => setAll(false), all)
  // The banner above the page changes while every badge is showing.
  useEffect(() => { onFull(all); return () => onFull(false) }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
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
  const round = 2 * Math.PI * 88
  const pins = pinned.map(byId).filter(Boolean)
  const working = badges.list.filter(x => x.next != null && !(x.secret && !x.earned) && !close.some(y => y.id === x.id))
    .sort((x, y) => (y.value / y.next) - (x.value / x.next) || x.name.localeCompare(y.name)).slice(0, 7)
  const earned = badges.list.filter(x => x.earned)
  const detail = sheet && (() => { const x = byId(sheet.id) || sheet; return <Detail badge={x} pinned={pinned.includes(x.id)} canPin={pinned.length < 3} onPin={() => togglePin(x)} onShare={() => share(x)} onClose={() => setSheet(null)} /> })()

  if (!all) return (
    <div className="st-trophies">
      <h2 ref={heading} tabIndex={-1} className="st-year__sr">Badges</h2>
      <p className="st-trophies__about"><b>Little trophies for your nights out.</b><br />They unlock as you go and add up to your level.</p>

      <div className="st-trophies__top">
        <div className="st-trophies__level">
          <button type="button" className="st-trophies__spin" aria-label="Play a little music" onClick={() => setBurst(n => n + 1)}>
            <svg viewBox="0 0 200 200" role="img" aria-label={`Level ${lv.level}, ${lv.title}: ${lv.into} of ${lv.needed} XP to level ${lv.level + 1}`}>
              <circle cx="100" cy="100" r="96" fill="#1f1c33" />
              <circle cx="100" cy="100" r="88" fill="none" stroke="#f472b6" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${Math.max(1, round * lv.fraction)} ${round}`} transform="rotate(-90 100 100)" />
              <circle cx="100" cy="100" r="76" fill="#e2e0ff" />
              {[64, 52].map(r => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#0c0c14" strokeOpacity=".25" strokeWidth="1.5" />)}
              <circle cx="100" cy="100" r="40" fill="#a78bfa" />
              <text x="100" y="95" textAnchor="middle" fill="#0c0c14" style={{ font: "800 13px 'DM Sans', sans-serif" }}>LEVEL</text>
              <text x="100" y="121" textAnchor="middle" fill="#0c0c14" style={{ font: "800 28px 'DM Sans', sans-serif" }}>{lv.level}</text>
            </svg>
            <NoteBurst run={burst} />
          </button>
          <div className="st-trophies__name">{lv.title} · {badges.earned} of {badges.total}<button type="button" aria-label="About levels and colours" aria-haspopup="dialog" onClick={() => setInfo(true)}><span aria-hidden="true">i</span></button></div>
        </div>
        <div className="st-trophies__pins">
          {[0, 1, 2].map(i => pins[i]
            ? <button key={pins[i].id} type="button" className="st-pin" onClick={() => setSheet(pins[i])}><Sticker badge={pins[i]} size={50} /><small>{pins[i].name}</small></button>
            : <button key={i} type="button" className="st-pin st-pin--empty" aria-label="Pin a badge" onClick={() => setPicking(true)}><span>+</span></button>)}
          <button type="button" className="st-trophies__edit" aria-haspopup="dialog" onClick={() => setPicking(true)}>✎ pins</button>
        </div>
      </div>

      <div className="st-xp">
        <div role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(lv.fraction * 100)}><i style={{ width: `${Math.round(lv.fraction * 100)}%` }} /></div>
        <p><b>{lv.into} of {lv.needed} XP</b> to level {lv.level + 1}. Badges come from your shows, so they come back after a restore.</p>
      </div>

      {close.length > 0 && (
        <ul className="st-near" aria-label="Closest to unlocking">
          {close.map(x => (
            <li key={x.id}>
              <button type="button" onClick={() => setSheet(x)}>
                <span data-keep-colour="" aria-hidden="true">{x.icon}</span>
                <b>{x.name}</b>
                <i aria-hidden="true"><u style={{ width: `${Math.round((x.value / x.next) * 100)}%` }} /></i>
                <small>{x.value} of {x.next}{x.unit ? ` ${x.unit}` : ''}</small>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="st-trophies__foot">
        <div className="st-collage">
          {working.map(x => (
            <button key={x.id} type="button" onClick={() => setSheet(x)} aria-label={`${x.name}: ${x.value} of ${x.next}`}>
              <Sticker badge={x} size={46} progress={x.value / x.next} />
              <small>{x.name}</small>
            </button>
          ))}
          <button type="button" className="st-collage__more" onClick={() => setAll(true)}>
            <span aria-hidden="true">›</span>
            <small>all {badges.total} badges</small>
          </button>
        </div>
      </div>

      {picking && (
        <ModalOverlay label="Pin badges" onDismiss={() => setPicking(false)} style={DIALOG_SCRIM}>
          <div className="st-finish">
            <div className="st-finish__head"><h2>Pinned · {pinned.length} of 3</h2><button type="button" aria-label="Close" onClick={() => setPicking(false)}>×</button></div>
            {earned.length === 0 && <p className="st-faves__empty">Earn a badge first, then pin it here.</p>}
            {earned.map(x => (
              <button key={x.id} type="button" className="st-go" aria-pressed={pinned.includes(x.id)} disabled={!pinned.includes(x.id) && pinned.length >= 3} onClick={() => togglePin(x)}>
                <span data-keep-colour="" aria-hidden="true" style={{ flex: 'none' }}>{x.icon}</span>
                <span><b>{x.name}</b></span>
                <i className="st-go__star" aria-hidden="true">{pinned.includes(x.id) ? '★' : '☆'}</i>
              </button>
            ))}
          </div>
        </ModalOverlay>
      )}
      {info && (
        <ModalOverlay label="Levels and colours" onDismiss={() => setInfo(false)} style={DIALOG_SCRIM}>
          <div className="st-finish">
            <div className="st-finish__head"><h2>Levels</h2><button type="button" aria-label="Close" onClick={() => setInfo(false)}>×</button></div>
            <p className="st-levels__note">Badges give XP: common 10, uncommon 20, rare 40, epic 80. A second tier pays double, a third triple.</p>
            <table className="st-levels">
              <thead><tr><th>level</th><th>name</th><th>from XP</th></tr></thead>
              <tbody>
                {LEVEL_TITLES.map((name, i) => (
                  <tr key={name} aria-current={Math.min(lv.level, LEVEL_TITLES.length) === i + 1 ? 'true' : undefined}>
                    <td>{i + 1}{i + 1 === LEVEL_TITLES.length ? '+' : ''}</td><td>{name}</td><td>{25 * (i + 1) * i}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="st-rims" aria-label="Rim colours">
              {[...Object.entries(TIER_COLOURS), ['one-time', 'var(--accent)'], ['locked', '#3a3a52']].map(([name, colour]) => <li key={name}><i data-keep-colour={TIER_COLOURS[name] ? '' : undefined} style={{ borderColor: colour }} />{name}</li>)}
            </ul>
          </div>
        </ModalOverlay>
      )}
      {detail}
    </div>
  )

  return (
    <div style={{ padding: '0 14px 40px' }} data-no-swipe="">
      <div className="st-banner st-banner--back">
        <button type="button" onClick={() => setAll(false)}>‹ Back to overview</button>
      </div>

      <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6, alignItems: 'center', paddingTop: 6 }}>
        {[['all', 'All'], ['earned', 'Earned'], ['locked', 'Locked']].map(([id, label]) => <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)} className="st-pill" style={{ background: '#13131f', border: '1px solid #2a2750', color: '#9491b8', cursor: 'pointer' }}>{label}</button>)}
      </div>
      <div role="search" className="st-search-row" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="search" aria-label="Search badges" placeholder="Search badges…" value={query} onChange={e => setQuery(e.target.value)} style={{ flex: 1, minWidth: 0, color: '#c4c2f0', fontFamily: "'DM Sans', sans-serif", fontSize: 13 }} />
        <button type="button" className="st-pill" aria-haspopup="dialog" aria-pressed={group !== 'all'} onClick={() => setCategories(true)} style={{ background: 'none', border: '1px solid #1f1f35', color: '#9491b8', cursor: 'pointer', flexShrink: 0 }}>{group === 'all' ? 'Categories' : BADGE_GROUPS.find(g => g.id === group)?.label}</button>
      </div>
      {categories && (
        <ModalOverlay label="Categories" onDismiss={() => setCategories(false)} style={DIALOG_SCRIM}>
          <div className="st-finish">
            <div className="st-finish__head"><h2>Categories</h2><button type="button" aria-label="Close" onClick={() => setCategories(false)}>×</button></div>
            {[{ id: 'all', label: 'All categories' }, ...BADGE_GROUPS].map(g => (
              <button key={g.id} type="button" className="st-go" aria-pressed={group === g.id} onClick={() => { setGroup(g.id); setCategories(false) }}>
                <span><b>{g.label}</b></span>
                <i className="st-go__star" aria-hidden="true">{group === g.id ? '✓' : ''}</i>
              </button>
            ))}
          </div>
        </ModalOverlay>
      )}

      <p role="status" style={{ ...muted, margin: '0 0 10px' }}>{shown.length === 0 ? 'No badges match.' : `${shown.length} badge${shown.length === 1 ? '' : 's'}`}</p>
      {BADGE_GROUPS.map(g => {
        const items = shown.filter(b => b.group === g.id)
        if (items.length === 0) return null
        const all = badges.list.filter(b => b.group === g.id)
        return (
          <section key={g.id} aria-labelledby={`badge-group-${g.id}`} style={{ marginBottom: 18 }}>
            <h3 id={`badge-group-${g.id}`} style={{ margin: '0 0 8px', fontSize: 12, fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9491b8', fontWeight: 400 }}>{g.label} · {all.filter(b => b.earned).length}/{all.length}</h3>
            <ul style={{ margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {items.map(b => <Tile key={b.id} badge={b} pop={justUnlocked(b)} onOpen={() => setSheet(b)} />)}
            </ul>
          </section>
        )
      })}
      {detail}
    </div>
  )
}
