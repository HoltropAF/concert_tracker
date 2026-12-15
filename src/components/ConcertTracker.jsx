import FavoritesTimeline from './FavoritesTimeline.jsx';
import ModalOverlay from './ModalOverlay.jsx';
import {apiFetch} from '../lib/api'
import {pressable} from '../lib/pressable'
import ShowSchedule from './ShowSchedule'
import PostShowLog from './PostShowLog'
import {canLogPostShow} from '../lib/postShowLog'
import {mergeTicketOptions} from '../lib/ticketOptions'
import {confirmWishDetails} from '../lib/wishlistUpdates'
import {reuseSpotifyLinks} from '../lib/spotifyReuse'
import {timetableRows,visibleShowTimeFields} from '../lib/showTimes'
import {cachedSchedule,checkShowSchedule,hasScheduleSuggestions,scheduleRequest,scheduleUpdatedEvent,showsDueForSchedule} from '../lib/showScheduleLookup'
import {showsToday, anniversaryShows, birthdaysToday, showCountdown, localDay, preparationItems, defaultPreparationItems, eveningPlanRows, eveningStops} from '../lib/showDay'
import TicketFiles, { OfflineTicketLibrary, TicketFileSheet } from './TicketFiles'
import {clearOfflineTickets, listTicketFiles, pruneExpiredTickets} from '../lib/ticketFiles'
import ShowControlSheet from './ShowControlSheet'
import {yearShowCounts} from '../lib/yearShowCounts'
import ReferenceComparison from './ReferenceComparison'
import ArtistPhotoSearch from './ArtistPhotoSearch'
import {createBackStack} from '../lib/backStack'
import {NavigationMemory,useRememberedState,useChangedValue} from './NavigationMemory'
import PerformanceDetails from './PerformanceDetails'
import ArtistMembers from './ArtistMembers'
import ShowMemberLineups from './ShowMemberLineups'
import {memberBirthdays, memberLineupLines} from '../lib/artistMembers'
import {performanceSongs, mapSetlistSongs, releaseNote, matchesSongLinkFilter} from '../lib/setlistRows'
import VenueLookup from './VenueLookup'
import { matchesShowType, visibleSongTotals } from '../lib/filterTotals'
import WishlistUpdateDetails, { WishlistUpdateProvider, WishlistCheckAll, WishlistUpdateBadge, ConcertSearchSettings } from './WishlistUpdates'
import { withCriedTag } from '../lib/criedTag'
// * The entire settracker UI lives in this one module. It is deliberately a single
// * file: every view reads from the same `concerts` array and `settings` object
// * passed down from App, and they share ~40 module-level helpers (date/cost/setlist
// * accessors) that would otherwise need a barrel of tiny imports.
// *
// * Layout of this file, top to bottom:
// *   1. Small shared primitives + hooks   (haptic, useExitingValue, useBackButton)
// *   2. HELPERS block                     (date math, cost totals, song accessors,
// *                                         friend colour hashing, colour-filter math)
// *   3. COMPONENTS block                  (form controls, charts, cards, setlists)
// *   4. The seven big views               ConcertDetail, StatsView, FriendsView,
// *                                         ArtistsView, SongsView, VenuesView,
// *                                         PhotoWallView, SettingsView, AddConcertForm
// *   5. MAIN APP                          the exported ConcertTracker shell
// *
// * State model: ConcertTracker owns all navigation and filter state and passes
// * plain props down. There is no context and no router — "navigation" is a `view`
// * string plus a set of `pending*Select` hand-off values (see the MAIN APP section).
// *
// ! Persistence is never done here. Every mutation goes through the onSaveConcert /
// ! onUpdateSetting props supplied by App, which are backed either by Supabase
// ! (useSupabase.js) or by localStorage (guest mode).
import { useState, useEffect, useCallback, useRef, useMemo, useLayoutEffect } from 'react'
import ConcertEditorTabs, { editorSectionTab } from './ConcertEditorTabs'
import { isSectionRow, isSectionEnd, SECTION_END, locationNoteRange, setLocationNoteEnd, normalizeSetlistRows, setlistSongs, moveSetlistRow, placeLegacyGuests, songGuestNames, uniqueGuestNames, filterSetlistPerformers, receiptSetlistRows } from '../lib/setlistRows'
import { uploadConcertPhoto, deleteConcertPhoto, getPhotoUrl, uploadArtistPhoto, deleteArtistPhoto, listUserPhotos, deletePhotos, readOfflinePhoto } from '../lib/photos'
import OfflinePhotos from './OfflinePhotos'
import { startSpotifyAuth, getValidSpotifyToken } from '../lib/spotify'
import { geocodeVenue } from '../lib/geocode'
import { supabase } from '../lib/supabase'
import { DEFAULT_SETTINGS } from '../lib/data'
import { useSWUpdate } from '../lib/swUpdate'
import { useAppInstall } from '../lib/appInstall'
import SpotifyMatcher from './SpotifyMatcher'
import VenueMap from './VenueMap'
import MapRepair from './MapRepair'
import CompleteBackup from './CompleteBackup'
import ConcertSearch from './ConcertSearch'
import UpcomingDiscovery from './UpcomingDiscovery'
import CalendarExport from './CalendarExport'
import {validCoordinates} from '../lib/venueCoordinates'
import {frequentVenues} from '../lib/quickEntry'
import html2canvas from 'html2canvas'
import FunLayer from './FunLayer'
import ToastHost from './Toast'
import EmptyArt, { artFor } from './EmptyArt'
import { buzz, canPlay, setFunPref } from '../lib/funPrefs'
import { FunSettings, SettingsSearch } from './SettingsFun'
import { useFunPrefs } from '../hooks/useFunPrefs'
import { createTapCounter } from '../lib/eggs'
import { fun, onFun, emitFun } from '../lib/funBus'
import { playful, UNDO_LINES, EGG_LINES } from '../lib/funCopy'
import { useMilestones } from '../hooks/useMilestones'
import { useBadges } from '../hooks/useBadges'
import BadgesView, { BadgesCard } from './BadgesView'
import CountdownChip from './Countdown'
import { useSeasonal } from '../hooks/useSeasonal'
import { EasterEgg, BirthdayField } from './SeasonalExtras'
import { clearSeen } from '../lib/seasonalTriggers'
import TicketStub from './TicketStub'
import MoodGlow from './MoodGlow'
import ShareCollage from './ShareCollage'
import { travelSummary } from '../lib/travel'
import YearReview, { YearReviewCard } from './YearReview'
import { clearTorn } from '../lib/ticketStub'
import { clearCelebrated } from '../lib/milestones'

// * Fires a short vibration where supported (mostly Android Chrome); silently
// * does nothing everywhere else (iOS Safari, desktop), so it's always safe to call.
// * Routed through lib/funPrefs so the Haptics switch and Reduce Motion are honoured.
const haptic = (ms = 12) => { buzz(ms); };

// * Keeps returning the last truthy `value` for `duration` ms after it goes
// * falsy, with `exiting=true` during that window — lets a component play an
// * exit animation before actually unmounting, instead of vanishing instantly.
function useExitingValue(value, duration = 280) {
  const [display, setDisplay] = useState(value);
  const [exiting, setExiting] = useState(false);
  const prevRef = useRef(value);
  useEffect(() => {
    if (value) {
      setDisplay(value);
      setExiting(false);
    } else if (prevRef.current) {
      prevRef.current = value;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setDisplay(null);
        setExiting(false);
        return;
      }
      setExiting(true);
      const t = setTimeout(() => { setDisplay(null); setExiting(false); }, duration);
      return () => clearTimeout(t);
    }
    prevRef.current = value;
  }, [value, duration]);
  return [display, exiting];
}

const ONBOARDING_STEPS = [
  { icon: '🎫', title: 'Track every show', body: 'Log concerts and festivals, with setlists, photos, ratings, and who you went with.' },
  { icon: '🎤', title: 'Artist pages, your way', body: 'Customize what shows on each artist\u2019s page — stats, photo gallery style, and important dates like birthdays and anniversaries.' },
  { icon: '🎵', title: 'Songs heard live', body: 'Every song from every setlist collects here automatically, sortable by how often you\u2019ve heard it.' },
  { icon: '👉', title: 'Small gestures, big shortcuts', body: 'Swipe or long-press a wishlist show to quickly remove it — no need to open it first.' },
];

// * Controlled — ConcertTracker owns `step` so the tour survives a re-render, and
// * `onDismiss` is what persists hasSeenOnboarding. Dismissing early (Skip, or the ×)
// * counts as seen; there is no "show me again" beyond resetting that setting.
function OnboardingTour({ step, setStep, onDismiss }) {
  const s = ONBOARDING_STEPS[step];
  const isLast = step === ONBOARDING_STEPS.length - 1;
  return (
    // * A floating card above the bottom bar, not a full-screen overlay: the demo stays
    // * visible and usable behind it, so the tour explains the app instead of hiding it.
    <div role="dialog" aria-label="Welcome tour" style={{ position: 'fixed', left: '50%', bottom: 82, transform: 'translateX(-50%)', width: 'calc(100% - 32px)', maxWidth: 400, zIndex: 600 }}>
      <div className="tab-fade-in" style={{ background: '#13131f', border: '1px solid #3a3466', borderRadius: 16, padding: '18px 18px 14px', textAlign: 'center', position: 'relative', boxShadow: '0 12px 36px rgba(0,0,0,0.6)' }}>
        <button onClick={onDismiss} aria-label="Close tour" style={{ position: 'absolute', top: 6, right: 6, width: 36, height: 36, background: 'none', border: 'none', color: '#7a78a0', fontSize: 18, cursor: 'pointer', lineHeight: 1 }}>×</button>
        <div aria-hidden="true" style={{ fontSize: 26, marginBottom: 6 }}>{s.icon}</div>
        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: '#e2e0ff', marginBottom: 6 }}>{s.title}</div>
        <div style={{ fontSize: 13, color: '#9491b8', lineHeight: 1.55, marginBottom: 14 }}>{s.body}</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 14 }}>
          {ONBOARDING_STEPS.map((_, i) => (
            <div key={i} style={{ width: i === step ? 18 : 6, height: 6, borderRadius: 99, background: i === step ? 'var(--accent)' : '#2e2e4a', transition: 'width 0.25s ease' }} />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)} style={{ flex: 1, background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: 'var(--text-muted)', padding: '11px', fontSize: 13, fontFamily: "'DM Mono', monospace", cursor: 'pointer' }}>Back</button>
          )}
          <button onClick={() => isLast ? onDismiss() : setStep(s => s + 1)} style={{ flex: 2, background: 'var(--accent)', border: 'none', borderRadius: 10, color: '#0c0c14', padding: '11px', fontSize: 13, fontWeight: 700, fontFamily: "'DM Sans', sans-serif", cursor: 'pointer' }}>
            {isLast ? "Let's go" : 'Next'}
          </button>
        </div>
        {!isLast && <button onClick={onDismiss} style={{ marginTop: 8, minHeight: 32, background: 'none', border: 'none', color: '#7a78a0', fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: 'pointer' }}>Skip tour</button>}
      </div>
    </div>
  );
}


// * Accent presets deliberately avoid hues already carrying meaning elsewhere
// * in the app: pink (festival), gold (favorite), green (wishlist), indigo (upcoming).
const ACCENT_PRESETS = {
  violet: { label: 'Violet', hex: '#a78bfa' },
  sky: { label: 'Sky', hex: '#38bdf8' },
  amber: { label: 'Amber', hex: '#fb923c' },
  rose: { label: 'Rose', hex: '#fb7185' },
  // Easter egg: unlocked by tapping the version number seven times (see SettingsView).
  afterglow: { label: 'Afterglow', hex: '#e879f9' },
};

// * Animates a number counting up from 0 to its target value on mount/change.
// * Re-triggers whenever `value` changes (e.g. switching between artists).
// ! Module-level and never cleared, so it survives unmount and even sign-out.
// ! Give each counter a stable `id` — reusing one across different stats means the
// ! second one silently skips its animation.
const countUpSeen = new Set(); // module-level: which CountUp ids have already animated this session
function CountUp({ value, duration = 900, id }) {
  const alreadySeen = id ? countUpSeen.has(id) : false;
  const [display, setDisplay] = useState(alreadySeen ? value : 0)
  useEffect(() => {
    if (id) countUpSeen.add(id);
    if (alreadySeen) { setDisplay(value); return; }
    let raf
    const start = performance.now()
    const from = 0
    const to = typeof value === 'number' ? value : 0
    const tick = now => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplay(Math.round(from + (to - from) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return display
}

// * Photos live in a private Supabase bucket, so a storage path can't be used as an
// * <img src> directly — it has to be exchanged for a signed URL first (getPhotoUrl
// * caches those). Renders a skeleton until the URL arrives.
// * `pos` holds an independent crop — { x, y, zoom } — per place the photo is framed
// * differently: 'detail' (16:9 show page), 'list' (5:2 shows-list card) and
// * 'memories' (1:1 grids). Older data only has a flat { x, y } from before crops
// * were split apart; CROP_VARIANTS.resolve treats that as a shared starting point
// * for whichever variant hasn't been individually adjusted yet.
const CROP_VARIANTS = [
  { key: 'detail', label: 'Detail view', ratio: '16 / 9' },
  { key: 'list', label: 'Shows list', ratio: '5 / 2' },
  { key: 'memories', label: 'Memories', ratio: '1' },
]
function resolveCropPos(pos, variant) {
  if (!pos) return { x: 50, y: 50, zoom: 1 }
  const v = pos[variant]
  if (v) return { x: v.x ?? 50, y: v.y ?? 50, zoom: v.zoom ?? 1 }
  if (typeof pos.x === 'number') return { x: pos.x, y: pos.y ?? 50, zoom: pos.zoom ?? 1 }
  if (pos._legacy) return { x: pos._legacy.x ?? 50, y: pos._legacy.y ?? 50, zoom: pos._legacy.zoom ?? 1 }
  return { x: 50, y: 50, zoom: 1 }
}
function PhotoImg({ path, style, pos, variant = 'list', eager = false }) {
  const [url, setUrl] = useState(null)
  const container = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    let offlineUrl
    setUrl(null); setLoaded(false); setFailed(false)
    const cleanup = () => { active = false; if (offlineUrl) URL.revokeObjectURL(offlineUrl) }
    const loadOffline = async () => {
      const photo = await readOfflinePhoto(path)
      if (!active || !photo) return null
      offlineUrl = URL.createObjectURL(photo)
      return offlineUrl
    }
    const load = async () => {
      const u = navigator.onLine === false ? await loadOffline() : await getPhotoUrl(path, attempt > 0) || await loadOffline()
      if (active) { setUrl(u); setFailed(!u) }
    }
    if (eager || attempt > 0 || !('IntersectionObserver' in window)) { load(); return cleanup }
    // Load several screens ahead, including horizontal photo strips. Once a URL
    // is ready, eager image loading starts the actual download immediately.
    let scrollRoot = container.current?.parentElement
    while (scrollRoot && !/(auto|scroll)/.test(`${getComputedStyle(scrollRoot).overflowX} ${getComputedStyle(scrollRoot).overflowY}`)) scrollRoot = scrollRoot.parentElement
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load() }
    }, {root:scrollRoot, rootMargin:'1600px 800px'})
    if (container.current) observer.observe(container.current)
    return () => { cleanup(); observer.disconnect() }
  }, [path, attempt, eager])
  const { x, y, zoom } = resolveCropPos(pos, variant)
  return (
    <div ref={container} className={!loaded && !failed ? 'skeleton' : undefined} style={{ ...style, overflow: 'hidden', position: style?.position || 'relative' }}>
      {url && !failed && <img src={url} alt="" loading="eager" decoding="async" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${x}% ${y}%`, transform: zoom !== 1 ? `scale(${zoom})` : undefined, transformOrigin: `${x}% ${y}%`, display: 'block', opacity: loaded ? 1 : 0 }} />}
      {failed && <span role="button" tabIndex={0} aria-label="Retry loading photo" onClick={e => { e.stopPropagation(); setAttempt(n => n + 1) }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setAttempt(n => n + 1) } }} style={{position:'absolute',inset:0,display:'grid',placeItems:'center',background:'#1a1a30',color:'#c4c2f0',cursor:'pointer',fontSize:12}}>↻ Retry photo</span>}
    </div>
  )
}

// Drag-to-reframe + zoom control for a concert photo. Nothing is re-encoded — this
// only writes a per-variant { x, y, zoom } into `photoPos`, applied everywhere via
// CSS object-position/transform. One tab is open at a time, and each of the three
// crops (detail/list/memories) is adjusted independently — reframing the square
// Memories crop doesn't touch the 16:9 detail crop or vice versa.
function PhotoAdjust({ path, pos, onChange }) {
  const [url, setUrl] = useState(null)
  const [activeTab, setActiveTab] = useState('detail')
  const boxRef = useRef(null)
  const drag = useRef(null)
  useEffect(() => { let on = true; getPhotoUrl(path).then(u => { if (on) setUrl(u) }); return () => { on = false } }, [path])
  const crop = resolveCropPos(pos, activeTab)
  const setCrop = next => {
    if (pos && typeof pos.x === 'number') {
      const { x, y, zoom, ...rest } = pos
      onChange({ ...rest, _legacy: { x, y: y ?? 50, zoom: zoom ?? 1 }, [activeTab]: next })
    } else {
      onChange({ ...(pos || {}), [activeTab]: next })
    }
  }
  const start = (cx, cy) => { drag.current = { x: cx, y: cy, px: crop.x, py: crop.y } }
  const move = (cx, cy) => {
    if (!drag.current || !boxRef.current) return
    const rect = boxRef.current.getBoundingClientRect()
    const nx = Math.max(0, Math.min(100, drag.current.px - ((cx - drag.current.x) / rect.width) * 100))
    const ny = Math.max(0, Math.min(100, drag.current.py - ((cy - drag.current.y) / rect.height) * 100))
    setCrop({ ...crop, x: Math.round(nx), y: Math.round(ny) })
  }
  const tab = CROP_VARIANTS.find(t => t.key === activeTab)
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        {CROP_VARIANTS.map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)} style={{ flex: 1, background: t.key === activeTab ? '#a78bfa' : 'none', border: '1px solid #2e2e50', borderRadius: 8, color: t.key === activeTab ? '#0c0c14' : '#6b6a8f', fontSize: 11, fontWeight: t.key === activeTab ? 700 : 400, padding: '6px 4px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>{t.label}</button>
        ))}
      </div>
      <div ref={boxRef}
        onTouchStart={e => { const t2 = e.touches[0]; start(t2.clientX, t2.clientY) }}
        onTouchMove={e => { const t2 = e.touches[0]; move(t2.clientX, t2.clientY) }}
        onTouchEnd={() => { drag.current = null }}
        onMouseDown={e => start(e.clientX, e.clientY)}
        onMouseMove={e => { if (e.buttons === 1) move(e.clientX, e.clientY) }}
        onMouseUp={() => { drag.current = null }}
        onMouseLeave={() => { drag.current = null }}
        style={{ width: '100%', aspectRatio: tab.ratio, borderRadius: 12, overflow: 'hidden', touchAction: 'none', cursor: 'grab', background: '#13131f', position: 'relative', border: '1px solid #2e2e50' }}>
        {url && <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${crop.x}% ${crop.y}%`, transform: crop.zoom !== 1 ? `scale(${crop.zoom})` : undefined, transformOrigin: `${crop.x}% ${crop.y}%`, display: 'block', pointerEvents: 'none' }} />}
        <div style={{ position: 'absolute', top: 8, left: 8, fontSize: 9, color: '#e2e0ff', background: '#0c0c14aa', padding: '3px 8px', borderRadius: 99, fontFamily: "'DM Mono', monospace", pointerEvents: 'none' }}>↕↔ drag to reframe</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em' }}>zoom</span>
        <input type="range" min="1" max="2.5" step="0.05" value={crop.zoom} onChange={e => setCrop({ ...crop, zoom: parseFloat(e.target.value) })} style={{ flex: 1 }} />
        <button onClick={() => setCrop({ x: 50, y: 50, zoom: 1 })} style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 8, color: 'var(--text-muted)', fontSize: 11, padding: '4px 12px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>reset</button>
      </div>
    </div>
  )
}

// Same focal-point drag as PhotoAdjust, but for an artist's page banner: one fixed
// 190px-tall crop and an explicit Done button, because it edits in place over the
// real banner rather than in a settings panel.
function ArtistBannerReframe({ path, pos, onChange, onDone }) {
  const [url, setUrl] = useState(null)
  const boxRef = useRef(null)
  const drag = useRef(null)
  useEffect(() => { let on = true; getPhotoUrl(path).then(u => { if (on) setUrl(u) }); return () => { on = false } }, [path])
  const p = pos || { x: 50, y: 50 }
  const start = (cx, cy) => { drag.current = { x: cx, y: cy, px: p.x ?? 50, py: p.y ?? 50 } }
  const move = (cx, cy) => {
    if (!drag.current || !boxRef.current) return
    const rect = boxRef.current.getBoundingClientRect()
    const nx = Math.max(0, Math.min(100, drag.current.px - ((cx - drag.current.x) / rect.width) * 100))
    const ny = Math.max(0, Math.min(100, drag.current.py - ((cy - drag.current.y) / rect.height) * 100))
    onChange({ x: Math.round(nx), y: Math.round(ny) })
  }
  return (
    <div style={{ background: "#0c0c14" }}>
      <div ref={boxRef}
        onTouchStart={e => { const t = e.touches[0]; start(t.clientX, t.clientY) }}
        onTouchMove={e => { const t = e.touches[0]; move(t.clientX, t.clientY) }}
        onTouchEnd={() => { drag.current = null }}
        onMouseDown={e => start(e.clientX, e.clientY)}
        onMouseMove={e => { if (e.buttons === 1) move(e.clientX, e.clientY) }}
        onMouseUp={() => { drag.current = null }}
        onMouseLeave={() => { drag.current = null }}
        style={{ width: "100%", height: 190, position: "relative", overflow: "hidden", touchAction: "none", cursor: "grab", background: "#13131f" }}>
        {url && <img src={url} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${p.x ?? 50}% ${p.y ?? 50}%`, display: "block", pointerEvents: "none" }} />}
        <div style={{ position: "absolute", top: 10, left: 10, fontSize: 10, color: "#e2e0ff", background: "#0c0c14aa", padding: "3px 9px", borderRadius: 99, fontFamily: "'DM Mono', monospace", pointerEvents: "none" }}>↕↔ drag to move</div>
      </div>
      <div style={{ display: "flex", gap: 8, padding: "10px 16px" }}>
        <button onClick={() => onChange({ x: 50, y: 50 })} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)', fontSize: 12, padding: "6px 14px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>Center</button>
        <button onClick={onDone} style={{ flex: 1, background: "#a78bfa", border: "none", borderRadius: 8, color: "#0c0c14", fontSize: 12, fontWeight: 700, padding: "6px 14px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>Done</button>
      </div>
    </div>
  )
}

// ============================================================
// HELPERS
// ============================================================

// ! Bump this and add a matching "## <version> — <date>" heading to
// ! public/changelog.md in every release. The two are read together: What's new
// ! shows only the installed release, so a
// ! mismatch between them means the current release notes cannot be shown.
const APP_VERSION = '1.1.55'
const LAST_SEEN_VERSION_KEY = 'last_seen_version'
// Supabase's free tier gives 1 GB of storage; used only to draw the usage bar.
const STORAGE_BUDGET = 1024 * 1024 * 1024
const formatBytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB'

// * Splits changelog.md into { version, date, entries } by its "## " headings.
// * Anything before the first heading (the title) is ignored.
function parseChangelog(text) {
  const releases = []
  for (const raw of (text || '').split('\n')) {
    const line = raw.trim()
    if (line.startsWith('## ')) {
      const heading = line.slice(3)
      const [version, date] = heading.split('—').map(s => s.trim())
      releases.push({ version, date: date || '', entries: [] })
    } else if (line.startsWith('- ') && releases.length > 0) {
      releases[releases.length - 1].entries.push(line.slice(2))
    }
  }
  return releases
}

// * Compares dotted versions numerically, so 1.10.0 sorts above 1.9.0 rather than
// * below it the way a string comparison would.
function versionIsNewer(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0
    if (x !== y) return x > y
  }
  return false
}

const CHART_GROUP_IDS = [
  { id: "activity",  label: "Activity"  },
  { id: "friends",   label: "Friends"   },
  { id: "places",    label: "Places"    },
  { id: "financial", label: "Financial" },
  { id: "music",     label: "Music"     },
];

// * Makes the phone's back gesture close an overlay instead of leaving the PWA.
// * Pushes a dummy history entry while `enabled`, and calls `onBack` when the user
// * pops it. Mount this in any component that behaves like a modal or detail page.
// ! Every simultaneously-open overlay pushes its own entry, so mounting order and
// ! unmount order must be strictly nested — two siblings both calling this will
// ! fight over the same history stack.
// ! history.go(-1) is asynchronous, and that used to break every navigation where
// ! one overlay replaced another in a single commit. Opening a show from a friend's
// ! page unmounted the whole tab tree (ConcertTracker early-returns the concert
// ! detail), so FriendsView's cleanup queued a pop while ConcertDetail synchronously
// ! pushed its own entry. The queued pop then landed on ConcertDetail's entry,
// ! popstate fired, and the show closed itself in the same frame — it looked exactly
// ! like tapping the photo did nothing.
//
// * So pops are deferred by one tick and counted. A mount that happens in the same
// * tick cancels a pending pop and reuses that entry instead of pushing a new one,
// * which makes an unmount-then-mount pair a no-op on the history stack rather than
// * a race between them.
let pendingBackPops = 0;
let backPopTimer = null;
function scheduleBackPop() {
  pendingBackPops++;
  if (backPopTimer) return;
  backPopTimer = setTimeout(() => {
    backPopTimer = null;
    const depth = history.state?.appBackDepth ?? (history.state?.appBack ? 1 : 0);
    const n = Math.min(pendingBackPops, depth);
    pendingBackPops = 0;
    if (n > 0) {
      backStack.discardNextPop();
      history.go(-n);
    }
  }, 0);
}
function claimPendingBackPop() {
  if (pendingBackPops > 0) { pendingBackPops--; return true; }
  return false;
}

const backStack=createBackStack();
const dispatchAppBack=()=>backStack.back();
function useBackButton(onBack, enabled = true) {
  const cb = useRef(onBack);
  const pushed = useRef(false);
  cb.current = onBack;
  useEffect(() => {
    if (!enabled) {
      if (pushed.current) { pushed.current = false; scheduleBackPop(); }
      return;
    }
    // * Reuse the entry an overlay unmounting in this same commit was about to give
    // * back, rather than popping it and immediately pushing an identical one.
    if (!claimPendingBackPop()) {
      const depth = history.state?.appBackDepth ?? (history.state?.appBack ? 1 : 0);
      history.pushState({ appBack: true, appBackDepth: depth + 1 }, '');
    }
    pushed.current = true;
    const handler = () => { pushed.current = false; cb.current(); };
    // Keep one listener so cleanup pops are consumed even after the last overlay closes.
    window.addEventListener('popstate',dispatchAppBack);
    const removeBack=backStack.add(handler);
    return () => {
      removeBack();
      // If this closed via a button/tab-switch rather than the actual back
      // gesture, the pushed history entry is still sitting there — pop it
      // ourselves so the browser history stack stays in sync with app state.
      if (pushed.current) { pushed.current = false; scheduleBackPop(); }
    };
  }, [enabled]);
}

// * Dates are stored as bare "YYYY-MM-DD" strings throughout the app, never as Date
// * objects. The "T00:00:00" suffix forces local-time parsing — without it the
// * browser reads a bare date as UTC and a show can display one day early west of
// * Greenwich. Any new date helper here must keep that suffix.
const formatDate = (dateStr) => {
  if (!dateStr || dateStr === '9999-12-31') return 'Date to be confirmed';
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const getYear = (dateStr) => dateStr.slice(0, 4);

// Whole months between two YYYY-MM-DD dates, order-independent. Counts calendar
// months rather than dividing by an average month length, so "3 Aug → 3 Nov" is
// exactly 3 and never 2 because of a short February.
const monthsBetween = (a, b) => {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  let months = (by - ay) * 12 + (bm - am);
  if (bd < ad) months -= 1;
  return Math.abs(months);
};

// "19 months" up to two years, then "2y 7m" — a raw month count stops being
// readable somewhere around the two-year mark.
const formatGap = (months) => {
  if (months < 24) return `${months} months`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m === 0 ? `${y} years` : `${y}y ${m}m`;
};

// * "Past" is a plain string comparison against today, which works because every
// * date is zero-padded YYYY-MM-DD. Cheaper than Date maths and used in hot filter
// * loops over the whole library.
// ! todayStr is computed once at module load. A session left open across midnight
// ! keeps yesterday's boundary until the page is reloaded.
const today = new Date();
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const isPast = (dateStr) => dateStr < todayStr;
// * The three show states are mutually exclusive in the UI but not in the data:
// * a wishlist entry also has a date, so isWish() must be checked *before* isPast().
const isWish = c => !!c?.wishlist;
const isOnline = c => c?.attendanceMode === 'online';
// * Best-effort icon from a free-text venue size/type, since users can type their
// * own sizes in Settings rather than picking from a fixed list. Returns null for
// * an empty input so callers can distinguish "no size set" from "unrecognised".
const venueTypeIcon = (sizeOrType, isFestival) => {
  if (isFestival) return '🎪';
  const s = (sizeOrType || '').toLowerCase();
  if (!s) return null;
  if (s.includes('stadium')) return '🏟️';
  if (s.includes('arena')) return '🏛️';
  if (s.includes('theatre') || s.includes('theater')) return '🎭';
  if (s.includes('club')) return '🎤';
  if (s.includes('bar')) return '🍸';
  if (s.includes('online') || s.includes('stream')) return '💻';
  if (s.includes('outdoor') || s.includes('park')) return '🌳';
  return '📍';
};
const ONLINE_COLOR = "#22d3ee";
const onlineTypeLabel = c => c?.onlineType === 'fanmeeting' ? 'Fanmeeting' : 'Concert';
const formatOnlineLocation = c => {
  const bits = [onlineTypeLabel(c)];
  if (c?.platform) bits.push(c.platform);
  return bits.join(' · ');
};

// * Same widening story as songs below: a support act used to be a bare string and
// * is now { name, role }, where role is 'support' or 'guest'. Old rows still hold
// * strings, so read them through these two accessors, never as s.name.
const getSupportName = s => typeof s === 'string' ? s : (s?.name || '');
const getSupportRole = s => typeof s === 'string' ? 'support' : (s?.role || 'support');
const getFriends = c => Array.isArray(c?.friends) ? c.friends : [];
// * `genre` widened from a single string to an array. Normalises both shapes to an
// * array so callers can always .map/.includes without a type check.
const getGenres = c => Array.isArray(c?.genre) ? c.genre.filter(Boolean) : (c?.genre ? [c.genre] : []);

// * Songs are stored as a plain string OR { name, info?, cover?, spotifyId? }.
// * Always use these helpers — never access song fields directly.
const getSongName = s => typeof s === 'string' ? s : (s?.name || '');
const getSongInfo = s => typeof s === 'string' || !s ? null : (s.info || null);
const getSongCover = s => typeof s === 'string' || !s ? null : (s.cover || null);
const overviewGuests = concert => uniqueGuestNames((concert.support || []).filter(s => getSupportRole(s) === 'guest').map(getSupportName));
const featuredGuests = concert => uniqueGuestNames([
  ...overviewGuests(concert),
  ...normalizeSetlistRows(concert.setlist).flatMap(songGuestNames),
  ...(concert.support || []).filter(s => getSupportRole(s) !== 'guest').flatMap(s =>
    normalizeSetlistRows(concert.supportSetlists?.[getSupportName(s)]).flatMap(songGuestNames)),
]);
const getSongVaries = s => typeof s === 'string' || !s ? false : !!s.varies; // song changes every night, regardless of encore status
const getSongKnown = s => typeof s === 'string' || !s ? null : (s.known ?? null); // true=knew it, false=discovered live, null/undefined=unmarked
// --- Color math for the display filter ---
// The app's light-mode + color-theme system works by applying a CSS `filter`
// (invert + hue-rotate combinations) over the whole dark-themed UI, rather than
// swapping to a separate light palette. That means a color chosen to look right
// in the raw dark theme can render completely differently once the filter hits
// it — e.g. a dark red can come out looking pink. Rather than guessing fixed
// replacement colors (which only happens to work for one specific light/theme
// combination), these helpers compute the actual filter math so we can solve
// for "what source color, after the user's current filter, looks like X".
function hexToRgb(hex) {
  hex = hex.replace('#', '');
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}
function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function invertRGB([r, g, b]) { return [255 - r, 255 - g, 255 - b]; }
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1 / 3);
  }
  return [r * 255, g * 255, b * 255];
}
function hueRotateRGB([r, g, b], deg) {
  const [h, s, l] = rgbToHsl(r, g, b);
  let nh = (h + deg / 360) % 1;
  if (nh < 0) nh += 1;
  return hslToRgb(nh, s, l);
}
// Given a settings object, returns a function that maps a "target dark-theme
// color" to the source color that will actually render as that target once
// the user's current light-mode/theme filter is applied.
const THEME_HUE_ROTATE = { purple: 0, blue: -50, green: -145, red: 90, orange: 130 }; // degrees; mono uses grayscale, not invertible meaningfully
function colorForDisplayFilter(settings) {
  const lightMode = !!settings.lightMode;
  const isMono = settings.colorTheme === 'mono';
  const themeDeg = isMono ? 0 : (THEME_HUE_ROTATE[settings.colorTheme] ?? 0); // hue is meaningless under grayscale, but lightMode's lightness-flip still needs compensating
  return targetHex => {
    if (!lightMode && !themeDeg) return targetHex; // no filter active, no compensation needed
    let c = hexToRgb(targetHex);
    if (themeDeg) c = hueRotateRGB(c, -themeDeg);
    if (lightMode) { c = hueRotateRGB(c, -180); c = invertRGB(c); }
    return rgbToHex(c);
  };
}

const getSongSectionLabel = s => typeof s === 'string' || !s ? null : (isSectionRow(s) ? s.label : s.sectionLabel || null); // e.g. "ENCORE", "ENCORE 2" — labels just this divider, doesn't imply anything about later songs
const getSongSectionCategory = s => typeof s === 'string' || !s ? null : (s.sectionCategory || null); // manual override, e.g. so "Acoustic Session" can be styled as a surprise/secret moment
// Buckets a section label into a filterable category, so "hide ments" doesn't also hide "encore".
// An explicit sectionCategory (set via the label editor) always wins over guessing from
// the text — e.g. "Acoustic Session" doesn't contain the word "surprise" but is one.
const sectionLabelCategory = (label, explicitCategory) => {
  if (label === SECTION_END) return null;
  if (explicitCategory === 'location') return 'headers';
  if (explicitCategory) return explicitCategory;
  if (!label) return null;
  const l = label.toLowerCase();
  // Word-boundary matching — a plain .includes('ment') was matching "depart-MENT",
  // wrongly bucketing "The Tortured Poets Department" as a Ment.
  if (/\bment\b/.test(l)) return 'ments';
  if (/\bencore\b/.test(l)) return 'encore';
  if (/\bsurprise\b|\bsecret\b/.test(l)) return 'surprise';
  return 'headers'; // era headers, intro, interlude, set 1/2, etc.
};
const getSongAlbum = s => typeof s === 'string' || !s ? null : (s.albumName || null);
// * Guards every setlist read: a setlist may be undefined (never entered) and may
// * contain nulls left behind by deletions, both of which crash a bare .map.
const getSongList = performanceSongs;
const formatDuration = ms => { if (!ms) return null; const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// Deterministic colored-initials avatar for friends — same name always gets the same hue.
// * Friends have no stored ID, only their name, so the colour has to be derived from
// * the name itself for it to stay stable across sessions and devices.
// ! Renaming a friend changes their colour, and two friends can collide on one hue.
const FRIEND_HUES = [265, 210, 340, 25, 165, 45, 190, 300];
const friendColor = name => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return FRIEND_HUES[hash % FRIEND_HUES.length];
};
const friendInitials = name => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
// Picks a transit emoji based on the words actually used, so "tram 5" and
// "Amsterdam Centraal" don't both get the same generic subway icon.
const transitEmoji = text => {
  const t = (text || '').toLowerCase();
  if (/\bbus\b/.test(t)) return '🚌';
  if (/\btram\b/.test(t)) return '🚊';
  if (/\b(metro|subway|underground)\b/.test(t)) return '🚇';
  if (/\b(train|station|centraal|central|gare|bahnhof|trein)\b/.test(t)) return '🚆';
  return '🚏';
};
// Detail-page header subtitle: each entry in `lines` is its own row; an entry
// that is itself an array gets its parts joined with " · " on that one row.
// Used on Venue/Artist/Song/Friend detail headers for consistency.
function DetailSubtitle({ lines }) {
  const shown = lines.map(l => Array.isArray(l) ? l.filter(Boolean) : (l ? [l] : [])).filter(l => l.length > 0);
  if (shown.length === 0) return null;
  return (
    <div style={{ marginTop: 3 }}>
      {shown.map((parts, i) => (
        <div key={i} style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", lineHeight: 1.5 }}>
          {parts.map((p, j) => <span key={j}>{j > 0 && ' · '}{p}</span>)}
        </div>
      ))}
    </div>
  );
}

function FriendAvatar({ name, size = 36 }) {
  const hue = friendColor(name);
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: `hsl(${hue}, 55%, 22%)`, border: `1px solid hsl(${hue}, 55%, 40%)`,
      color: `hsl(${hue}, 70%, 78%)`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: size * 0.36,
    }}>{friendInitials(name)}</div>
  );
}
// Sum of a concert's ticket line-items (name + price each, so add-ons/fan-club
// fees/etc. can be itemized) — falls back to the legacy single ticketPrice
// number for older entries that predate this.
// ! Not every cost read goes through here. StatsView's financial charts (totalSpent,
// ! yearTicketSum, totalTickets, most-expensive) still read c.ticketPrice directly,
// ! so a show saved with only itemized `tickets` counts as €0 in those stats.
const ticketTotal = c => {
  if (c && Array.isArray(c.tickets) && c.tickets.length > 0) {
    return c.tickets.reduce((s, t) => s + (parseFloat(t.price) || 0), 0);
  }
  return (c && c.ticketPrice) || 0;
};
// Kept as a no-op so old call sites that still add `+ extraCostTotal(c)` don't
// break — the travel/stay/food/other cost breakdown itself has been removed.
const extraCostTotal = () => 0;

const DONUT_PALETTE = ["#a78bfa","#f472b6","#38bdf8","#34d399","#fb923c","#818cf8","#e879f9","#22d3ee","#facc15","#fb7185"];
const GENRE_COLORS = DONUT_PALETTE;
const GENRE_COLORS_PASTEL = ["#d4c4fd","#fbb3d4","#9dd9f9","#96e9cd","#fdc898","#bbbcf9","#f3b6fb","#90eaf7","#fde98a","#fdb4bf"];
const VENUE_COLORS = DONUT_PALETTE;

const loadXlsx = () => import('xlsx');

// ============================================================
// COMPONENTS
// ============================================================

// * Tapping the currently selected star clears the rating (onChange(null)) — there
// * is no separate "unrate" control, and 1 star has to stay distinguishable from
// * "not rated yet". Callers pass `max` from settings.ratingSystem (5 or 10).
function StarRating({ value, onChange, max = 5 }) {
  const [popped, setPopped] = useState(null);
  return (
    <div style={{ display: "flex", gap: max === 10 ? 3 : 6 }}>
      {Array.from({ length: max }, (_, i) => i + 1).map(n => (
        <button
          key={n}
          onClick={() => { buzz('star'); setPopped(value === n ? null : n); if (value !== n) emitFun('rate', { n, max }); onChange(value === n ? null : n); }}
          className={popped === n ? "star-pop" : undefined}
          onAnimationEnd={() => setPopped(null)}
          style={{
            background: "none", border: "none", cursor: "pointer",
            fontSize: max === 10 ? 18 : 22, color: n <= (value || 0) ? "#a78bfa" : "#2e2e4a",
            padding: 0, lineHeight: 1
          }}
        >★</button>
      ))}
    </div>
  );
}

// Single- or multi-select dropdown used for the tag-style fields (genre, language,
// venue size…).
// * `selected` accepts a string or an array; `onToggle(option)` is called with the
// * option that was tapped and the caller decides whether that means set or toggle.
// * Passing `onAddNew` appends an inline "+ Add new…" row, so a value that isn't in
// * Settings yet can be created without leaving the form.
function DropdownSelect({ options, selected, onToggle, multi = false, placeholder = "Select...", accentColor = "#a78bfa", onAddNew = null }) {
  const [open, setOpen] = useState(false);
  const [addingNew, setAddingNew] = useState(false);
  const [newValue, setNewValue] = useState('');
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);
  const selectedArr = Array.isArray(selected) ? selected : selected ? [selected] : [];
  const summary = selectedArr.length === 0 ? placeholder : selectedArr.join(', ');
  const submitNew = () => {
    const v = newValue.trim();
    if (v && onAddNew) onAddNew(v);
    setNewValue('');
    setAddingNew(false);
    if (!multi) setOpen(false);
  };
  return (
    <div ref={ref} style={{ position: 'relative', marginBottom: 12 }}>
      <button onClick={() => setOpen(o => !o)} style={{ width: '100%', background: '#0c0c14', border: `1px solid ${open ? accentColor : '#2e2e50'}`, borderRadius: 8, color: selectedArr.length ? '#c4c2f0' : '#4a4870', padding: '8px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{summary}</span>
        <span style={{ color: 'var(--text-muted)', fontSize: 10, marginLeft: 8, flexShrink: 0 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: '#13131f', border: `1px solid ${accentColor}44`, borderRadius: 8, marginTop: 4, maxHeight: 220, overflowY: 'auto', boxShadow: '0 8px 24px #00000060' }}>
          {options.map(opt => {
            const isSelected = selectedArr.includes(opt);
            return (
              <button key={opt} onClick={() => { onToggle(opt); if (!multi) setOpen(false); }} style={{ width: '100%', background: isSelected ? `${accentColor}18` : 'none', border: 'none', borderBottom: '1px solid #1f1f35', color: isSelected ? '#e2e0ff' : '#6b6a8f', padding: '9px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 16, flexShrink: 0, color: '#34d399', fontSize: 14 }}>{isSelected ? '✓' : ''}</span>
                {opt}
              </button>
            );
          })}
          {onAddNew && (
            addingNew ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 10px' }}>
                <input aria-label="New option…"
                  autoFocus value={newValue} onChange={e => setNewValue(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') submitNew(); if (e.key === 'Escape') { setNewValue(''); setAddingNew(false); } }}
                  placeholder="New option…" style={{ flex: 1, background: '#0c0c14', border: `1px solid ${accentColor}`, borderRadius: 6, color: '#e2e0ff', padding: '5px 8px', fontFamily: "'DM Mono', monospace", fontSize: 12 }}
                />
                <button onClick={submitNew} style={{ background: 'none', border: 'none', color: accentColor, fontSize: 15, cursor: 'pointer', padding: '0 4px' }}>✓</button>
              </div>
            ) : (
              <button onClick={() => setAddingNew(true)} style={{ width: '100%', background: 'none', border: 'none', color: accentColor, padding: '9px 12px', fontFamily: "'DM Mono', monospace", fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>+ Add new…</button>
            )
          )}
        </div>
      )}
    </div>
  );
}

function Badge({ children, color = "#1a2e26", textColor = "#a78bfa" }) {
  return (
    <span style={{
      display: "inline-block", padding: "2px 8px", borderRadius: 99,
      fontSize: 11, fontWeight: 600, letterSpacing: "0.04em",
      background: color, color: textColor, border: "1px solid #2a3d35"
    }}>{children}</span>
  );
}

// Itemized tickets: each line has a name (e.g. "Ticket", "Fan club add-on",
// "Booking fee") and a price; the sum is the concert's ticket cost. Lets you
// split out add-ons while still counting as one total for stats/graphs.
function TicketsFields({ value, onChange, labelStyle, inputStyle }) {
  const tickets = value || [];
  const update = (i, key, v) => onChange(tickets.map((t, j) => j === i ? { ...t, [key]: v } : t));
  const remove = i => onChange(tickets.filter((_, j) => j !== i));
  const add = () => onChange([...tickets, { name: tickets.length === 0 ? 'Ticket' : '', price: '' }]);
  const subtotal = tickets.reduce((s, t) => s + (parseFloat(t.price) || 0), 0);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={labelStyle}>Tickets</div>
        <button onClick={add} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '3px 10px', cursor: 'pointer', fontFamily: "'DM Mono',monospace" }}>+ Add item</button>
      </div>
      {tickets.map((t, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <input value={t.name || ''} placeholder="e.g. Ticket, Fee, Add-on" onChange={e => update(i, 'name', e.target.value)} style={{ ...inputStyle, flex: 1 }} />
          <span style={{ color: 'var(--text-muted)' }}>€</span>
          <input type="number" value={t.price || ''} placeholder="0.00" onChange={e => update(i, 'price', e.target.value)} style={{ ...inputStyle, width: 80 }} />
          <button onClick={() => remove(i)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 16, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
        </div>
      ))}
      {subtotal > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>
          <span>Ticket total</span>
          <span style={{ color: '#a78bfa' }}>€{subtotal.toFixed(2)}</span>
        </div>
      )}
    </div>
  );
}

// Ring chart used by every "breakdown" stat (genres, venues, spend). Segments are
// drawn as stroked arcs rather than filled wedges, so the hole size is just the
// stroke width and no masking is needed.
// - centerText: `undefined` draws the default big `label`; `null` draws nothing;
//   a string or array of strings draws those lines instead.
// - showLabels places each segment's % (or labelTexts[i]) outside the ring, and
//   pads the viewBox so those labels aren't clipped.
function Donut({ segments, size = 120, label = "total", showLabels = false, labelTexts = null, centerText = undefined, labelPad = 0.18 }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (total === 0) return null;
  const cx = size/2, cy = size/2, r = size*0.36, stroke = size*0.15;
  const labelR = r + stroke + size*labelPad;
  const GAP = segments.length > 1 ? 3 : 0;
  let angle = -90;
  const arcs = segments.map((seg, idx) => {
    const pct = seg.value / total;
    const segDeg = pct * 360 - GAP;
    const midDeg = angle + GAP/2 + Math.max(0.1, segDeg)/2;
    const s = ((angle + GAP/2) * Math.PI) / 180;
    const e = ((angle + GAP/2 + Math.max(0.1, segDeg)) * Math.PI) / 180;
    const midRad = (midDeg * Math.PI) / 180;
    angle += pct * 360;
    const x1 = cx + r * Math.cos(s), y1 = cy + r * Math.sin(s);
    const x2 = cx + r * Math.cos(e), y2 = cy + r * Math.sin(e);
    const lx = cx + labelR * Math.cos(midRad), ly = cy + labelR * Math.sin(midRad);
    const rawLabel = labelTexts ? labelTexts[idx] : `${Math.round(pct*100)}%`;
    const arcLabel = (!labelTexts && rawLabel && rawLabel.length > 7) ? rawLabel.slice(0, 6) + '…' : rawLabel;
    return { ...seg, pct, lx, ly, arcLabel, d: segDeg <= 0 ? null : `M ${x1} ${y1} A ${r} ${r} 0 ${segDeg > 180 ? 1 : 0} 1 ${x2} ${y2}` };
  });
  const pad = showLabels ? Math.max(size*0.1, labelR - size/2 + size*0.14) : 0;
  const vb = `${-pad} ${-pad} ${size + pad*2} ${size + pad*2}`;
  return (
    <svg overflow="visible" width={size + pad*2} height={size + pad*2} viewBox={vb} style={{ overflow: "visible", display: "block" }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#0d0d1a" strokeWidth={stroke} />
      {arcs.map((a, i) => a.d && (
        <path key={i} d={a.d} fill="none" stroke={a.color} strokeWidth={stroke} strokeLinecap="butt" />
      ))}
      {showLabels && arcs.map((a, i) => a.pct > 0.05 && a.d && a.arcLabel && (
        <text key={`l${i}`} x={a.lx} y={a.ly} textAnchor="middle" dominantBaseline="middle" fill={a.color} fontSize={size*0.09} fontFamily="'DM Mono',monospace" fontWeight="600">{a.arcLabel}</text>
      ))}
      {centerText === undefined ? (
        <>
          <text x={cx} y={cy - size*0.08} textAnchor="middle" dominantBaseline="middle" fill="#e2e0ff" fontSize={size*0.16} fontFamily="'Syne',sans-serif" fontWeight="800">{label.split(' ')[0]}</text>
          {label.split(' ').length > 1 && <text x={cx} y={cy + size*0.11} textAnchor="middle" dominantBaseline="middle" fill="#6b6a8f" fontSize={size*0.10} fontFamily="'DM Mono',monospace">{label.split(' ').slice(1).join(' ')}</text>}
        </>
      ) : centerText !== null ? (
        Array.isArray(centerText) ? (
          centerText.map((line, li) => (
            <text key={li} x={cx} y={cy + (li - (centerText.length - 1) / 2) * size * 0.13 + 2} textAnchor="middle" dominantBaseline="middle" fill="#6b6a8f" fontSize={size*0.11} fontFamily="'DM Mono',monospace">{line}</text>
          ))
        ) : (
          <text x={cx} y={cy+2} textAnchor="middle" dominantBaseline="middle" fill="#6b6a8f" fontSize={size*0.11} fontFamily="'DM Mono',monospace">{centerText}</text>
        )
      ) : null}
    </svg>
  );
};


function ChartToggle({ options, value, onChange, color = "#a78bfa" }) {
    return (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 12 }}>
    {options.map(o => (
      <button key={o.id} aria-pressed={value === o.id} onClick={() => onChange(o.id)} style={{
        padding: "5px 10px", minHeight: 36, borderRadius: 99, fontSize: '0.6875rem', cursor: "pointer",
        fontFamily: "'DM Mono', monospace", fontWeight: 600,
        background: value === o.id ? color : "none",
        color: value === o.id ? "#0c0c14" : "var(--text-muted)",
        border: `1px solid ${value === o.id ? color : "#1f1f35"}`,
      }}>{o.label}</button>
    ))}
  </div>
);
  }

// Small confirmation popup: "Save 'X' to your [tags]?" — shown when someone types
// a brand-new custom value (merch category, genre, etc.) directly on a show, so they
// can optionally promote it to a permanent, reusable option without going to Settings.
// Renders nothing for an empty `value`, so callers can mount it unconditionally.
function SaveTagPrompt({ value, label, onConfirm, onDismiss }) {
  if (!value || !value.trim()) return null;
  return (
    <ModalOverlay label={`Save to your ${label}?`} onDismiss={onDismiss} style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 400,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 20
    }}>
      <div style={{
        background: "#13131f", border: "1px solid #2e2e50", borderRadius: 14,
        padding: "20px 18px", maxWidth: 320, width: "100%", textAlign: "center"
      }}>
        <div style={{ fontSize: 14, color: "#e2e0ff", marginBottom: 6, fontFamily: "'DM Sans', sans-serif" }}>
          Save <span style={{ color: "#a78bfa", fontWeight: 700 }}>"{value.trim()}"</span> to your {label}?
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 18, fontFamily: "'DM Mono', monospace", lineHeight: 1.5 }}>
          You'll be able to pick it from the list next time.
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button data-initial-focus onClick={onDismiss} style={{ flex: 1, padding: "10px", borderRadius: 9, background: "none", border: "1px solid #2e2e50", color: 'var(--text-muted)', fontSize: 13, cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>Just this once</button>
          <button onClick={onConfirm} style={{ flex: 1, padding: "10px", borderRadius: 9, background: "#a78bfa", border: "1px solid #a78bfa", color: "#0c0c14", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>Save it</button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// "+ Add new" pill that expands into a small inline text input. Used next to genre/subgenre/
// language/venue-size pill rows so a brand-new option can be typed directly on a show, instead
// of only being addable from Settings. On confirm, calls onAdd(value) which the caller is
// expected to use to both apply the value to the current show AND offer SaveTagPrompt.
function AddNewTagPill({ onAdd, accentColor = '#a78bfa' }) {
  const [adding, setAdding] = useState(false);
  const [value, setValue] = useState('');
  const triggerRef = useRef(null);
  const shouldRestoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!adding && shouldRestoreFocus.current) {
      shouldRestoreFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [adding]);

  if (!adding) {
    return (
      <button ref={triggerRef} onClick={() => setAdding(true)} style={{
        padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer',
        background: 'none', color: accentColor, border: `1px dashed ${accentColor}66`, fontWeight: 600
      }}>+ Add new</button>
    );
  }

  const submit = () => {
    const v = value.trim();
    shouldRestoreFocus.current = true;
    if (v) onAdd(v);
    setValue('');
    setAdding(false);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <input aria-label="New…"
        autoFocus value={value} onChange={e => setValue(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          if (e.key === 'Escape') { e.preventDefault(); shouldRestoreFocus.current = true; setValue(''); setAdding(false); }
        }}
        onBlur={() => { if (!value.trim()) setAdding(false); }}
        placeholder="New…" style={{
          width: 90, padding: '4px 8px', borderRadius: 99, fontSize: 12,
          background: '#0c0c14', border: `1px solid ${accentColor}`, color: '#e2e0ff',
          fontFamily: "'DM Mono', monospace"
        }}
      />
      <button onClick={submit} aria-label="Apply new value" style={{ background: 'none', border: 'none', color: accentColor, fontSize: 14, cursor: 'pointer', padding: '0 2px' }}>✓</button>
    </div>
  );
}

// * Wraps the portion of `text` matching `query` in a highlighted span.
// * Case-insensitive, matches the first occurrence only. Falls back to plain
// * text if there's no query or no match, so it's always safe to use.
function HighlightMatch({ text, query }) {
  if (!query || !text) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span style={{ color: '#a78bfa', fontWeight: 800, background: 'rgba(167,139,250,0.18)', borderRadius: 3 }}>{text.slice(idx, idx + query.length)}</span>
      {text.slice(idx + query.length)}
    </>
  );
}


function EmptyState({ title, detail, actionLabel, onAction, icon = '🎫' }) {
  return (
    <div style={{ textAlign: 'center', padding: '42px 18px', border: '1px dashed #1f1f35', borderRadius: 12, background: '#10101b', margin: '14px 0' }}>
      {artFor(icon) ? <EmptyArt icon={icon} /> : <div style={{ fontSize: 30, marginBottom: 10, opacity: 0.7 }}>{icon}</div>}
      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: '#c4c2f0', marginBottom: 8 }}>{title}</div>
      {detail && <div style={{ color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.6, fontFamily: "'DM Mono', monospace", marginBottom: actionLabel ? 16 : 0 }}>{detail}</div>}
      {actionLabel && <button onClick={onAction} style={{ minHeight: 40, padding: '9px 14px', borderRadius: 8, border: '1px solid #a78bfa', background: '#1a1a30', color: '#a78bfa', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: "'DM Mono', monospace" }}>{actionLabel}</button>}
    </div>
  );
}

// Inclusive day count for a festival: 18–20 Aug is 3 days, not 2. Returns 1 for a
// missing or non-later endDate, so single-day festivals and half-filled entries
// both behave sensibly.
function festivalDays(startDate, endDate) {
  if (!startDate) return 1;
  if (!endDate || endDate <= startDate) return 1;
  return Math.max(1, Math.round((new Date(endDate) - new Date(startDate)) / 86400000) + 1);
}

// An act's own performance date within a multi-day festival — day 1 is the
// festival's start date, day 2 is +1 day, etc. Falls back to the start date
// if the act has no day set (single-day festival or untagged).
function actDate(festivalStartDate, act) {
  if (!festivalStartDate) return festivalStartDate;
  if (!act?.day || act.day <= 1) return festivalStartDate;
  const d = new Date(festivalStartDate + 'T00:00:00');
  d.setDate(d.getDate() + (act.day - 1));
  return d.toISOString().slice(0, 10);
}

function FestivalActsSection({ acts = [], onChange, startDate, endDate, readOnly = false, ratingMax = 5, onArtistClick = null, allArtists = [] }) {
  const [input, setInput] = useState('');
  const [day, setDay] = useState(1);
  const [urlInput, setUrlInput] = useState('');
  const [importState, setImportState] = useState('idle');
  const [importError, setImportError] = useState('');
  const [noteOpenFor, setNoteOpenFor] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const numDays = festivalDays(startDate, endDate);

  const add = () => {
    const name = input.trim();
    if (!name) return;
    const thisDay = numDays > 1 ? day : null;
    const isDupe = acts.some(a => a.name.toLowerCase() === name.toLowerCase() && a.day === thisDay);
    if (isDupe) { setInput(''); return; } // already added for this exact day, nothing to do
    onChange([...acts, { name, day: thisDay, highlight: false, rating: null }]);
    setInput('');
  };

  const update = (i, patch) => onChange(acts.map((a, j) => j === i ? { ...a, ...patch } : a));
  const remove = (i) => onChange(acts.filter((_, j) => j !== i));

  const importFromUrl = async () => {
    const url = urlInput.trim();
    if (!url.includes('setlist.fm/festival/')) { setImportError('Paste a setlist.fm/festival/ URL'); setImportState('error'); return; }
    setImportState('loading'); setImportError('');
    try {
      const r = await apiFetch(`/api/festival?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(15000) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { setImportError(data.error || 'Could not load the page'); setImportState('error'); return; }

      // Map each day's date to a day number using startDate
      const newActs = [...acts];
      const seen = new Set(acts.map(a => `${a.name.toLowerCase()}|${a.day ?? ''}`));
      for (const { date, artists } of data.days) {
        let dayNum = null;
        if (startDate && date) {
          const diff = Math.round((new Date(date) - new Date(startDate)) / 86400000);
          if (diff >= 0) dayNum = diff + 1;
        }
        const thisDay = numDays > 1 ? dayNum : null;
        for (const name of artists) {
          const key = `${name.toLowerCase()}|${thisDay ?? ''}`;
          if (!seen.has(key)) {
            seen.add(key);
            newActs.push({ name, day: thisDay, highlight: false, rating: null });
          }
        }
      }
      onChange(newActs);
      setUrlInput(''); setImportState('idle');
    } catch (e) {
      setImportError(`Couldn't add the line-up${e?.message ? ` (${e.message})` : ''}. Check the festival's dates and try again, or add the acts by hand.`); setImportState('error');
    }
  };

  const days = numDays > 1 ? Array.from({ length: numDays }, (_, i) => i + 1) : [];
  const byDay = numDays > 1
    ? days.map(d => ({ d, list: acts.filter(a => a.day === d) })).concat(acts.filter(a => !a.day).length ? [{ d: null, list: acts.filter(a => !a.day) }] : [])
    : [{ d: null, list: acts }];

  const inputStyle = { background: '#13131f', border: '1px solid #2a4a3a', borderRadius: 8, color: '#c4c2f0', padding: '7px 10px', fontFamily: "'DM Mono', monospace", fontSize: 12 };
  const labelStyle = { fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 };

  return (
    <div>
      {!readOnly && (
        <div style={{ marginBottom: acts.length ? 12 : 10 }}>
          {importState === 'error' && (
            <div style={{ fontSize: 11, color: '#f472b6', fontFamily: "'DM Mono', monospace", marginBottom: 6 }}>
              {importError} <button onClick={() => setImportState('idle')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer' }}>dismiss</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={urlInput} onChange={e => setUrlInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && urlInput && importFromUrl()} placeholder="Paste setlist.fm/festival/… URL to import lineup" style={{ ...inputStyle, flex: 1 }} />
            <button onClick={importFromUrl} disabled={!urlInput.trim() || importState === 'loading'} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '0 12px', cursor: 'pointer', opacity: !urlInput.trim() ? 0.4 : 1, flexShrink: 0 }}>
              {importState === 'loading' ? '…' : 'Import'}
            </button>
          </div>
        </div>
      )}
      {byDay.map(({ d, list }) => (
        <div key={d ?? 'none'}>
          {numDays > 1 && <div style={{ ...labelStyle, marginTop: d ? 10 : 0 }}>{d ? `Day ${d}` : 'Untagged'}</div>}
          {list.map((act) => {
            const i = acts.indexOf(act);
            return (
              <div key={act.name} style={{ marginBottom: 5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {numDays > 1 && !readOnly && (
                  <select value={act.day ?? ''} onChange={e => update(i, { day: e.target.value ? parseInt(e.target.value) : null })}
                    style={{ ...inputStyle, padding: '4px 6px', width: 62, flexShrink: 0 }}>
                    <option value=''>—</option>
                    {days.map(d2 => <option key={d2} value={d2}>Day {d2}</option>)}
                  </select>
                )}
                {readOnly && onArtistClick ? (
                  <button onClick={() => onArtistClick(act.name)} style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 13, color: act.highlight ? '#f472b6' : '#c4c2f0', fontWeight: act.highlight ? 600 : 400, textDecoration: 'underline', textDecorationColor: 'transparent' }}
                    onMouseEnter={e => e.currentTarget.style.textDecorationColor = 'currentcolor'} onMouseLeave={e => e.currentTarget.style.textDecorationColor = 'transparent'}>{act.name}</button>
                ) : (
                  <span style={{ flex: 1, fontSize: 13, color: act.highlight ? '#f472b6' : '#c4c2f0', fontWeight: act.highlight ? 600 : 400 }}>{act.name}</span>
                )}
                {!readOnly && (
                  <button onClick={() => update(i, { highlight: !act.highlight })} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: act.highlight ? '#f472b6' : '#2e2e4a', padding: 0, lineHeight: 1 }}>♥</button>
                )}
                {readOnly && act.highlight && <span style={{ fontSize: 12, color: '#f472b6' }}>♥</span>}
                {!readOnly ? (
                  <div style={{ display: 'flex', gap: 2 }}>
                    {Array.from({ length: ratingMax }, (_, ri) => (
                      <button key={ri} onClick={() => update(i, { rating: act.rating === ri + 1 ? null : ri + 1 })}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: act.rating >= ri + 1 ? '#a78bfa' : '#2e2e4a', padding: 0, lineHeight: 1 }}>★</button>
                    ))}
                  </div>
                ) : act.rating ? (
                  <span style={{ fontSize: 11, color: '#a78bfa' }}>{'★'.repeat(act.rating)}</span>
                ) : null}
                {!readOnly && (
                  <button onClick={() => { if (noteOpenFor === act.name) { setNoteOpenFor(null); } else { setNoteOpenFor(act.name); setNoteInput(act.note || ''); } }}
                    style={{ background: 'none', border: 'none', color: act.note || noteOpenFor === act.name ? '#a78bfa' : '#4a4870', cursor: 'pointer', fontSize: 12, padding: 0, lineHeight: 1 }}>✎</button>
                )}
                {!readOnly && <button onClick={() => remove(i)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, padding: 0, lineHeight: 1 }}>×</button>}
              </div>
              {act.note && noteOpenFor !== act.name && (
                <div style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace", marginTop: 1 }}>{act.note}</div>
              )}
              {!readOnly && noteOpenFor === act.name && (
                <div style={{ marginTop: 4 }}>
                  <input aria-label={`Note about ${act.name}…`}
                    autoFocus value={noteInput}
                    onChange={e => setNoteInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { update(i, { note: noteInput.trim() || null }); setNoteOpenFor(null); } if (e.key === 'Escape') setNoteOpenFor(null); }}
                    placeholder={`Note about ${act.name}…`}
                    style={{ width: '100%', background: '#0c0c14', border: '1px solid #a78bfa44', borderRadius: 7, color: '#c4c2f0', padding: '5px 10px', fontFamily: "'DM Mono', monospace", fontSize: 12, boxSizing: 'border-box' }}
                  />
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    <button onMouseDown={() => { update(i, { note: noteInput.trim() || null }); setNoteOpenFor(null); }} style={{ background: 'none', border: '1px solid #a78bfa55', borderRadius: 6, color: '#a78bfa', fontSize: 10, padding: '3px 10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>
                      Save note
                    </button>
                    {act.note && <button onMouseDown={() => { update(i, { note: null }); setNoteOpenFor(null); }} style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 6, color: 'var(--text-muted)', fontSize: 10, padding: '3px 10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>Remove</button>}
                  </div>
                </div>
              )}
              </div>
            );
          })}
        </div>
      ))}
      {!readOnly && (
        <div style={{ display: 'flex', gap: 6, marginTop: acts.length ? 10 : 0 }}>
          {numDays > 1 && (
            <select value={day} onChange={e => setDay(parseInt(e.target.value))} style={{ ...inputStyle, padding: '6px 8px', width: 72, flexShrink: 0 }}>
              {days.map(d => <option key={d} value={d}>Day {d}</option>)}
            </select>
          )}
          <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Or add artist manually…" list="festival-act-suggestions" style={{ ...inputStyle, flex: 1 }} />
          <datalist id="festival-act-suggestions">
            {allArtists.map(a => <option key={a} value={a} />)}
          </datalist>
          <button onClick={add} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '0 12px', cursor: 'pointer', flexShrink: 0 }}>+</button>
        </div>
      )}
      {readOnly && acts.length === 0 && <div style={{ fontSize: 11, color: '#2e2e4a', fontFamily: "'DM Mono', monospace" }}>no acts logged</div>}
    </div>
  );
}

// Month-grid calendar with status/mode dot indicators per day, plus a list of that
// day's shows underneath. Operates on the full concerts list (not the filtered/sorted
// list used by the regular Shows list) so every status — want to go, upcoming, went,
// online, offline — stays visible regardless of the List view's filters/sort.
function CalendarMode({ concerts, month, onMonthChange, selectedDate, onSelectDate, onOpen }) {
  const { year, month: monthIdx } = month;

  const byDate = useMemo(() => {
    const map = {};
    const addToDay = (key, c) => {
      if (!map[key]) map[key] = [];
      map[key].push(c);
    };
    for (const c of concerts) {
      if (!c.date) continue;
      const startKey = c.date.slice(0, 10);
      // Festivals (and any show with a later endDate) span multiple days — register
      // the show on every day in its range, not just the start date, so a 3-day
      // festival shows dots and appears in the day-list for each of its days.
      if (c.endDate && c.endDate > c.date) {
        let cursor = new Date(startKey + 'T00:00:00');
        const end = new Date(c.endDate.slice(0, 10) + 'T00:00:00');
        let guard = 0;
        while (cursor <= end && guard < 60) { // 60-day cap as a sanity guard against bad data
          const key = cursor.toISOString().slice(0, 10);
          addToDay(key, c);
          cursor.setDate(cursor.getDate() + 1);
          guard++;
        }
      } else {
        addToDay(startKey, c);
      }
    }
    return map;
  }, [concerts]);

  const statusOf = (c) => isWish(c) ? 'wish' : isPast(c.date) ? 'went' : 'upcoming';
  const STATUS_COLOR = { wish: '#34d399', upcoming: '#818cf8', went: '#a78bfa' };
  const isMultiDay = (c) => !!(c.endDate && c.endDate > c.date);

  const firstOfMonth = new Date(year, monthIdx, 1);
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const startWeekday = firstOfMonth.getDay(); // 0 = Sunday
  const todayKey = new Date().toISOString().slice(0, 10);

  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null); // pad to full weeks for clean bar rendering
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const dateKeyFor = (d) => `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const monthStartKey = dateKeyFor(1);
  const monthEndKey = dateKeyFor(daysInMonth);

  // Multi-day festivals (bars), one row per festival that overlaps this month, broken
  // into per-week segments so each segment can be drawn within a single grid row —
  // a festival spanning a week boundary gets two segments, one per row.
  const multiDayFestivals = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const c of concerts) {
      if (!isMultiDay(c) || seen.has(c.id)) continue;
      const startKey = c.date.slice(0, 10);
      const endKey = c.endDate.slice(0, 10);
      if (endKey < monthStartKey || startKey > monthEndKey) continue; // doesn't overlap this month
      seen.add(c.id);
      list.push(c);
    }
    return list;
  }, [concerts, monthStartKey, monthEndKey]);

  const festivalRowSegments = (week, weekIdx) => {
    // For a given week (array of 7 day-numbers or null), find every festival bar segment
    // that should render on this row, with its start column and column span clamped to the week.
    return multiDayFestivals.map((c, fi) => {
      const startKey = c.date.slice(0, 10);
      const endKey = c.endDate.slice(0, 10);
      let firstCol = -1, lastCol = -1;
      week.forEach((d, col) => {
        if (d === null) return;
        const key = dateKeyFor(d);
        if (key >= startKey && key <= endKey) {
          if (firstCol === -1) firstCol = col;
          lastCol = col;
        }
      });
      if (firstCol === -1) return null;
      return { concert: c, startCol: firstCol, span: lastCol - firstCol + 1, colorIndex: fi };
    }).filter(Boolean);
  };

  const FESTIVAL_BAR_COLORS = ['#f472b6', '#fb923c', '#facc15', '#60a5fa', '#34d399'];

  const monthLabel = firstOfMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const goPrevMonth = () => onMonthChange(monthIdx === 0 ? { year: year - 1, month: 11 } : { year, month: monthIdx - 1 });
  const goNextMonth = () => onMonthChange(monthIdx === 11 ? { year: year + 1, month: 0 } : { year, month: monthIdx + 1 });

  const selectedShows = selectedDate ? (byDate[selectedDate] || []) : [];

  return (
    <div style={{ paddingTop: 8 }}>
      {/* Month header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button onClick={goPrevMonth} style={{ background: 'none', border: '1px solid #1f1f35', borderRadius: 8, color: 'var(--text-muted)', width: 30, height: 30, cursor: 'pointer', fontSize: 14 }}>‹</button>
        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 700, color: '#e2e0ff' }}>{monthLabel}</div>
        <button onClick={goNextMonth} style={{ background: 'none', border: '1px solid #1f1f35', borderRadius: 8, color: 'var(--text-muted)', width: 30, height: 30, cursor: 'pointer', fontSize: 14 }}>›</button>
      </div>

      {/* Weekday labels */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 4 }}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={i} style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", padding: '4px 0' }}>{d}</div>
        ))}
      </div>

      {/* Day grid — rendered week by week so multi-day festival bars can span columns within a row */}
      <div style={{ marginBottom: 16 }}>
        {weeks.map((week, weekIdx) => {
          const segments = festivalRowSegments(week, weekIdx);
          return (
            <div key={weekIdx} style={{ position: 'relative', marginBottom: segments.length > 0 ? 8 + segments.length * 7 : 2 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
                {week.map((d, col) => {
                  if (d === null) return <div key={col} />;
                  const dateKey = dateKeyFor(d);
                  const allShows = byDate[dateKey] || [];
                  const shows = allShows.filter(c => !isMultiDay(c)); // multi-day festivals get a bar, not a dot
                  const isToday = dateKey === todayKey;
                  const isSelected = dateKey === selectedDate;
                  const statuses = [...new Set(shows.map(statusOf))];
                  const hasOnline = shows.some(isOnline);
                  const hasOffline = shows.some(c => !isOnline(c));
                  return (
                    <button
                      key={col}
                      onClick={() => onSelectDate(allShows.length > 0 ? (isSelected ? null : dateKey) : null)}
                      style={{
                        aspectRatio: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        background: isSelected ? '#1a1a30' : 'none',
                        border: isToday ? '1px solid #a78bfa' : isSelected ? '1px solid #2e2e50' : '1px solid transparent',
                        borderRadius: 8, cursor: allShows.length > 0 ? 'pointer' : 'default', padding: 0, position: 'relative'
                      }}
                    >
                      <span style={{ fontSize: 12, color: isToday ? '#a78bfa' : allShows.length > 0 ? '#e2e0ff' : '#4a4870', fontWeight: isToday ? 700 : 400 }}>{d}</span>
                      {shows.length > 0 && (
                        <div style={{ display: 'flex', gap: 2, marginTop: 2 }}>
                          {statuses.slice(0, 2).map(s => (
                            <span key={s} style={{ width: 4, height: 4, borderRadius: 99, background: STATUS_COLOR[s], display: 'inline-block' }} />
                          ))}
                          {(hasOnline && hasOffline) ? (
                            <>
                              <span style={{ width: 4, height: 4, borderRadius: 99, background: ONLINE_COLOR, display: 'inline-block' }} />
                              <span style={{ width: 4, height: 4, borderRadius: 99, background: '#6b6a8f', display: 'inline-block' }} />
                            </>
                          ) : hasOnline ? (
                            <span style={{ width: 4, height: 4, borderRadius: 99, background: ONLINE_COLOR, display: 'inline-block' }} />
                          ) : null}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              {/* Festival bars for this week, stacked below the day cells */}
              {segments.map((seg, si) => (
                <button
                  key={seg.concert.id}
                  onClick={() => { const sk = seg.concert.date.slice(0,10); const ek = seg.concert.endDate.slice(0,10); const within = selectedDate >= sk && selectedDate <= ek; onSelectDate(within ? null : sk); }}
                  title={seg.concert.artist}
                  style={{
                    position: 'absolute', left: `calc(${seg.startCol} * (100% / 7) + 2px)`,
                    width: `calc(${seg.span} * (100% / 7) - 4px)`,
                    top: `calc(100% + ${si * 7}px)`, height: 5, borderRadius: 3,
                    background: FESTIVAL_BAR_COLORS[seg.colorIndex % FESTIVAL_BAR_COLORS.length],
                    border: 'none', padding: 0, cursor: 'pointer',
                    opacity: byDate[selectedDate]?.some(c => c.id === seg.concert.id) ? 1 : 0.85
                  }}
                />
              ))}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 16, fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>
        {[['wish', 'Want to go'], ['upcoming', 'Upcoming'], ['went', 'Went']].map(([k, label]) => (
          <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: 99, background: STATUS_COLOR[k], display: 'inline-block' }} />{label}
          </span>
        ))}
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 6, height: 6, borderRadius: 99, background: ONLINE_COLOR, display: 'inline-block' }} />Online
        </span>
        {multiDayFestivals.length > 0 && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 10, height: 5, borderRadius: 3, background: FESTIVAL_BAR_COLORS[0], display: 'inline-block' }} />Multi-day festival
          </span>
        )}
      </div>

      {/* Selected day's shows */}
      <div style={{ borderTop: '1px solid #1f1f35', paddingTop: 14 }}>
        {!selectedDate ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace", padding: '20px 0' }}>
            Tap a date with a dot to see its shows.
          </div>
        ) : selectedShows.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace", padding: '20px 0' }}>
            No shows on {new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}.
          </div>
        ) : (
          <>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 8 }}>
              {new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} — {selectedShows.length} show{selectedShows.length > 1 ? 's' : ''}
            </div>
            {selectedShows.map(c => {
              const isMultiDay = c.endDate && c.endDate > c.date;
              let dayLabel = null;
              if (isMultiDay) {
                const dayNum = Math.round((new Date(selectedDate + 'T00:00:00') - new Date(c.date.slice(0, 10) + 'T00:00:00')) / 86400000) + 1;
                const totalDays = Math.round((new Date(c.endDate.slice(0, 10) + 'T00:00:00') - new Date(c.date.slice(0, 10) + 'T00:00:00')) / 86400000) + 1;
                dayLabel = `Day ${dayNum} of ${totalDays}`;
              }
              return (
                <div key={c.id}>
                  {dayLabel && (
                    <div style={{ fontSize: 10, color: '#f472b6', fontFamily: "'DM Mono', monospace", marginBottom: 4, paddingLeft: 2 }}>{dayLabel}</div>
                  )}
                  <ConcertCard concert={c} onOpen={onOpen} compact={false} />
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}


// The one row component used by every list of shows in the app (Shows, calendar
// day list, wishlist). Its left border colour is the app's status language and is
// used consistently elsewhere: cyan = online, pink = festival, violet = been,
// green = want to go, indigo = upcoming.
// * Passing `onDelete` turns on swipe-left and long-press to reveal a delete
// * action. Only the wishlist does this — deleting a show you actually attended
// * should require opening it, not a stray gesture.
// * `compact` is forced on for any not-yet-happened show: there is no photo,
// * rating or setlist to show yet, so the full card would be mostly empty.
function ConcertCard({ concert, onOpen, compact = false, showPhoto = true, showVenue = true, showGenreTags = true, onDelete = null }) {
  const saleTime = concert.ticketSaleAt ? new Date(concert.ticketSaleAt).getTime() : NaN;
  const saleStarted = saleTime <= Date.now();
  const past = isPast(concert.date) && !concert.wishlist;
  const effectiveCompact = compact || (!past && !concert.photo);
  const isFestival = concert.type === "festival";
  const online = isOnline(concert);
  const accentColor = online ? ONLINE_COLOR : isFestival ? "#f472b6" : past ? "#a78bfa" : concert.wishlist ? "#34d399" : "#818cf8";
  const [swipeX, setSwipeX] = useState(0);
  const swipeStart = useRef(null);
  const longPressTimer = useRef(null);
  const REVEAL = 76;
  const [removing, setRemoving] = useState(false);
  const rowRef = useRef(null);
  // * Shrinks the row away before the delete lands; with Reduce Motion it is instant.
  const removeRow = () => {
    if (!canPlay('animations') || !rowRef.current) { onDelete(concert); setSwipeX(0); return; }
    rowRef.current.style.setProperty('--row-h', rowRef.current.offsetHeight + 'px');
    setRemoving(true);
    setTimeout(() => onDelete(concert), 240);
  };
  const onTouchStart = e => {
    if (!onDelete) return;
    swipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, base: swipeX };
    longPressTimer.current = setTimeout(() => { haptic(15); setSwipeX(-REVEAL); longPressTimer.current = null; }, 480);
  };
  const onTouchMove = e => {
    if (!onDelete || !swipeStart.current) return;
    const dx = e.touches[0].clientX - swipeStart.current.x;
    const dy = e.touches[0].clientY - swipeStart.current.y;
    if (longPressTimer.current && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
    if (Math.abs(dy) > Math.abs(dx)) return; // vertical scroll, don't hijack
    const next = Math.min(0, Math.max(-REVEAL, swipeStart.current.base + dx));
    setSwipeX(next);
  };
  const onTouchEnd = () => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
    if (!onDelete || !swipeStart.current) return;
    setSwipeX(x => {
      const opening = x < -REVEAL / 2;
      if (opening) haptic();
      return opening ? -REVEAL : 0;
    });
    swipeStart.current = null;
  };

  if (effectiveCompact) {
    const card = (
      <button onClick={() => swipeX === 0 && onOpen(concert)} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} style={{
        width: "100%", textAlign: "left", background: past ? "#17172a" : concert.wishlist ? "#0d1f16" : "#0f1638",
        border: `1px solid ${past ? "#1f1f35" : concert.wishlist ? "#1e3a2a" : "#33397a"}`,
        borderLeft: `3px solid ${accentColor}`,
        borderRadius: 8, padding: "7px 12px", cursor: "pointer",
        display: "flex", alignItems: "center", gap: 10,
        transform: `translateX(${swipeX}px)`, transition: swipeStart.current ? "none" : "transform 0.25s ease",
        position: "relative",
      }}>
        <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 700, color: "#e2e0ff", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {concert.artist}
          <WishlistUpdateBadge concert={concert} />
        </span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>
          {concert.date && concert.date !== '9999-12-31' ? formatDate(concert.date) : ''}
        </span>
        {concert.rating ? (
          <span style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
            {(concert.tags || []).includes('Cried') && <span title="Cried here" style={{ fontSize: 10 }}>💧</span>}
            <span style={{ color: concert.favorite ? "#facc15" : "#a78bfa", fontSize: 11 }}>{"★".repeat(Math.min(concert.rating, 10))}</span>
          </span>
        ) : concert.wishlist ? (
          <span style={{ fontSize: 10, color: "#34d399", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>optional</span>
        ) : !past ? (
          <span style={{ fontSize: 10, color: "#818cf8", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>upcoming</span>
        ) : null}
        {concert.wishlist && Number.isFinite(saleTime) && (
          <span title={saleStarted ? 'Sale started — check seller for availability' : 'Ticket sale upcoming'} aria-label={saleStarted ? 'Sale started — check seller for availability' : 'Ticket sale upcoming'} style={{ fontSize: 11, flexShrink: 0 }}>
            {saleStarted ? '🎫' : '🔔'}
          </span>
        )}
      </button>
    );
    if (!onDelete) return <div style={{ marginBottom: 4 }}>{card}</div>;
    return (
      <div ref={rowRef} className={removing ? "row-leave" : undefined} style={{ position: "relative", marginBottom: 4, borderRadius: 8, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: "#7f1d3a", display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 14 }}>
          <button onClick={() => { haptic(20); removeRow(); }} style={{ background: "none", border: "none", color: "#fff", fontSize: 11, minHeight: 44, padding: "0 6px", fontFamily: "'DM Mono', monospace", fontWeight: 700, cursor: "pointer" }}>Remove</button>
        </div>
        {card}
      </div>
    );
  }

  const hasPhotoDivider = !!concert.photo;
  return (
    <button
      onClick={() => onOpen(concert)}
      style={{
        width: "100%", textAlign: "left", background: past ? "#17172a" : concert.wishlist ? "#0d1f16" : "#0f1638",
        border: `1px solid ${past ? "#1f1f35" : concert.wishlist ? "#1e3a2a" : "#33397a"}`,
        borderLeft: `3px solid ${accentColor}`,
        borderRadius: 12, padding: "8px 10px", cursor: "pointer",
        transition: "all 0.15s ease", marginBottom: 8, position: "relative"
      }}
    >
      <WishlistUpdateBadge concert={concert} />
      {hasPhotoDivider && (
        <>
          <PhotoImg eager path={concert.photo} pos={concert.photoPos} variant="list" style={{ width: "100%", height: 108, borderRadius: "8px 8px 0 0", marginBottom: 8 }} />
        </>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            {isFestival && <Badge color="#1a1a30">FEST</Badge>}
            <span style={{
              fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 700,
              color: "#e2e0ff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis"
            }}>{concert.artist}</span>
            {concert.seenAs && !isFestival && (() => {
              const cfg = {
                Support: { bg: "#1a2a3d", color: "#60a5fa" },
                Guest:   { bg: "#2d2010", color: "#fbbf24" },
              }[concert.seenAs];
              return cfg ? (
                <span style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", fontWeight: 600, letterSpacing: "0.05em", padding: "2px 6px", borderRadius: 99, background: cfg.bg, color: cfg.color, flexShrink: 0 }}>{concert.seenAs.toUpperCase()}</span>
              ) : null;
            })()}
          </div>
          {concert.tour && !isFestival && (
            <div style={{ fontSize: 11, color: "#a78bfa", fontWeight: 600, marginBottom: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {concert.tour}
            </div>
          )}
          <div style={{fontSize:11,color:'#9491b8',fontFamily:"'DM Mono', monospace",lineHeight:1.4}}>
            {formatDate(concert.date)}{concert.endDate && concert.endDate !== concert.date ? ' – '+formatDate(concert.endDate) : ''}
            {showVenue && (online ? ' · '+formatOnlineLocation(concert) : [concert.venue,concert.room].filter(Boolean).length ? ' · '+[concert.venue,concert.room].filter(Boolean).join(' · ') : '')}
          </div>
          {(concert.city || getFriends(concert).length > 0 || concert.solo) && (
            <div style={{fontSize:11,color:'#9491b8',marginTop:3,lineHeight:1.4}}>
              {[!online && concert.city,getFriends(concert).length ? 'with '+getFriends(concert).join(', ') : concert.solo ? 'solo' : null].filter(Boolean).join(' · ')}
            </div>
          )}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {concert.rating && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
              {(concert.tags || []).includes('Cried') && <span title="Cried here" style={{ fontSize: 11 }}>💧</span>}
              <span style={{ color: concert.favorite ? "#facc15" : "#a78bfa", fontSize: 13 }}>
                {"★".repeat(Math.min(concert.rating, 10))}
              </span>
            </div>
          )}
          {!past && (
            <div style={{ fontSize: 10, color: "#818cf8", fontFamily: "'DM Mono', monospace", marginTop: 4 }}>
              <CountdownChip concert={concert} />
            </div>
          )}
          {(getSongList(concert.setlist).length > 0 || Object.values(concert.supportSetlists || {}).some(s => getSongList(s).length > 0)) && (
            <div style={{ fontSize: 17, color: 'var(--text-muted)', marginTop: 4 }}>♪</div>
          )}
        </div>
      </div>
      {showGenreTags && (concert.favorite || (concert.tags || []).length > 0) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {concert.favorite && <Badge color="#2a2410" textColor="#facc15">★ all-time fave</Badge>}
          {(concert.tags || []).map(t => <Badge key={t} color="#1a1030">{t}</Badge>)}
        </div>
      )}
      {showGenreTags && (getGenres(concert).length > 0 || concert.subgenre) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {getGenres(concert).map(g => <Badge key={g} color="#13131f">{g}</Badge>)}
          {concert.subgenre && <Badge color="#13131f">{concert.subgenre}</Badge>}
        </div>
      )}
    </button>
  );
}

// Which optional parts of a setlist are visible. Toggled per-user in Settings and
// threaded down as `setlistView`; every key defaults to shown except album names.
const DEFAULT_SETLIST_VIEW = { notes: true, albums: false, ments: true, encore: true, surprise: true, headers: true, covers: true };
const SETLIST_SCOPES = [
  ['all', 'All performers'],
  ['headliner', 'Headliner only'],
  ['support', 'Support acts only'],
  ['guests', 'Songs with guests'],
  ['support-guests', 'Support acts + guest songs'],
];

function concertSetlistPerformers(concert) {
  const headliner = { key: '__headliner__', name: concert.artist, role: 'headliner',
    songs: placeLegacyGuests(concert.setlist, concert.supportSetlists, overviewGuests(concert)).rows };
  if (concert.type === 'festival') return [headliner];
  const support = (concert.support || []).filter(act => getSupportRole(act) !== 'guest').map(act => {
    const name = getSupportName(act);
    return { key: name, name, role: 'support', songs: normalizeSetlistRows(concert.supportSetlists?.[name]) };
  });
  return [...support, headliner];
}

function SetlistScopeSelect({ options, value, onChange, style }) {
  return <select aria-label="Setlist performers" value={value} onChange={e => onChange(e.target.value)}
    style={{ background: '#13131f', color: '#c4c2f0', border: '1px solid #2e2e50', borderRadius: 8, minHeight: 44, maxWidth: '100%', padding: '6px 8px', fontSize: 16, ...style }}>
    {options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
  </select>;
}
// The setlist editor + reader, used once for the headliner and once per support act
// on the same concert.
// * `overrideSongs` / `overrideArtist` are how support acts reuse this component:
// * when set, it edits concert.supportSetlists[overrideArtist] instead of
// * concert.setlist, and `onSaveSetlist` is expected to route the write accordingly.
function SetlistSection({ concert, settings, onSaveSetlist, overrideSongs = null, overrideArtist = null, readOnly = false, onArtistClick, allArtists = [], setlistView = DEFAULT_SETLIST_VIEW, sortMode = 'night', onSetCriedSong = null, criedSong = undefined }) {
  const effectKey = concert.id + (overrideArtist || '');
  const sourceSongs = overrideSongs ?? concert.setlist;
  const [songs, setSongs] = useState(() => normalizeSetlistRows(sourceSongs));
  const [newRowType, setNewRowType] = useState('song');
  const [insertAt, setInsertAt] = useState('end');
  const dragRow = useRef(null);
  const [songInput, setSongInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [fetchState, setFetchState] = useState('idle');
  const [fetchError, setFetchError] = useState('');
  const [coverInput, setCoverInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [editPanelIdx, setEditPanelIdx] = useState(null);
  const guestOptions = readOnly ? [] : featuredGuests(concert);

  useEffect(() => { setSongs(normalizeSetlistRows(sourceSongs)); }, [effectKey, overrideSongs, concert.setlist]);

  const save = (newSongs) => {
    const next = normalizeSetlistRows(newSongs);
    setSongs(next);
    onSaveSetlist?.(next);
  };

  const insertRow = row => {
    const next = [...songs];
    next.splice(insertAt === 'end' ? next.length : Math.min(Number(insertAt), next.length), 0, row);
    save(next);
  };

  const addSong = () => {
    const t = songInput.trim();
    if (!t) return;
    insertRow(newRowType === 'section' ? { type: 'section', label: t } : newRowType === 'medley' ? {type:'medley',name:t,parts:[]} : t);
    setSongInput('');
  };

  const moveRow = (from, to) => { save(moveSetlistRow(songs, from, to)); setEditPanelIdx(null); };
  const rowButtons = i => <span style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
    <button type="button" draggable onDragStart={e => { dragRow.current = i; e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { dragRow.current = null; }} aria-label={`Drag row ${i + 1}`} style={{ background: 'none', color: '#a78bfa', border: 0, padding: '5px', cursor: 'grab' }}>⠿</button>
    <button type="button" disabled={i === 0} aria-label={`Move row ${i + 1} up`} onClick={() => moveRow(i, i - 1)} style={{ background: 'none', color: '#a78bfa', border: 0, padding: '5px', opacity: i === 0 ? 0.3 : 1 }}>↑</button>
    <button type="button" disabled={i === songs.length - 1} aria-label={`Move row ${i + 1} down`} onClick={() => moveRow(i, i + 1)} style={{ background: 'none', color: '#a78bfa', border: 0, padding: '5px', opacity: i === songs.length - 1 ? 0.3 : 1 }}>↓</button>
  </span>;
  const dropRow = (e, i) => { e.preventDefault(); if (dragRow.current !== null) moveRow(dragRow.current, i); dragRow.current = null; };

  const applyCover = (idx, artist) => {
    save(songs.map((s, i) => {
      if (i !== idx) return s;
      const base = typeof s === 'string' ? { name: s } : { ...s };
      if (artist) base.cover = artist === true ? true : artist;
      else delete base.cover;
      return base;
    }));
  };

  const applyNote = (idx, note) => {
    save(songs.map((s, i) => {
      if (i !== idx) return s;
      const base = typeof s === 'string' ? { name: s } : { ...s };
      const trimmed = (note || '').trim();
      if (trimmed) base.info = trimmed;
      else delete base.info;
      return base;
    }));
  };

  const applyKnown = (idx, known) => {
    save(songs.map((s, i) => {
      if (i !== idx) return s;
      const base = typeof s === 'string' ? { name: s } : { ...s };
      const current = getSongKnown(s);
      const next = current === known ? null : known; // tapping the same state again clears it
      if (next === null) delete base.known;
      else base.known = next;
      return base;
    }));
  };

  const toggleGuest = (idx, artist) => {
    save(songs.map((s, i) => {
      if (i !== idx) return s;
      const base = typeof s === 'string' ? { name: s } : { ...s };
      const guests = songGuestNames(s);
      const remaining = guests.filter(name => name.toLowerCase() !== artist.toLowerCase());
      base.guests = remaining.length === guests.length ? [...guests, artist] : remaining;
      delete base.feat;
      return base;
    }));
  };

  const applyVaries = idx => {
    save(songs.map((s, i) => {
      const base = typeof s === 'string' ? { name: s } : { ...s };
      if (i === idx) {
        if (base.varies) delete base.varies;
        else base.varies = true;
      }
      return base;
    }));
  };

  const coverSuggestions = coverInput.length > 0
    ? allArtists.filter(a => String(a || '').toLowerCase().includes(coverInput.toLowerCase())).slice(0, 5)
    : [];

  const fetchByUrl = async () => {
    const url = urlInput.trim();
    if (!url.includes('setlist.fm/setlist/')) { setFetchError('bad_url'); setFetchState('error'); return; }
    setFetchState('loading');
    setFetchError('');
    try {
      const r = await apiFetch(`/api/setlist?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(15000) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 422) { if (data.debug) console.warn('[setlist] parse failed:', data.debug); throw new Error('parse_error'); }
      if (!r.ok) throw new Error([401,429].includes(r.status) && data.error ? data.error : 'fetch_error');
      if (!data.songs?.length) throw new Error('parse_error');
      save(data.songs);
      setUrlInput('');
      setFetchState('idle');
    } catch (e) {
      setFetchError(e.message);
      setFetchState('error');
    }
  };

  const errorMsg = {
    bad_url: 'Paste a full setlist.fm show URL (setlist.fm/setlist/…)',
    fetch_error: 'Could not load the page — check your connection.',
    parse_error: 'Could not read the songs from that page. Try adding them manually.',
  };

  const searchArtist = overrideArtist || concert.artist;
  const searchUrl = `https://www.setlist.fm/search?query=${encodeURIComponent(searchArtist)}${concert.venue ? '+' + encodeURIComponent(concert.venue) : ''}+${concert.date.slice(0, 4)}`;
  const inputStyle = { flex: 1, background: '#13131f', border: '1px solid #2a4a3a', borderRadius: 8, color: '#c4c2f0', padding: '7px 12px', fontFamily: "'DM Mono', monospace", fontSize: 13 };

  // Display order can differ from the underlying (editable) song order when
  // sorted by album — origIdx keeps edit callbacks pointed at the real song.
  const displayList = (sortMode === 'album' && readOnly)
    ? songs.map((s, i) => ({ song: s, origIdx: i })).filter(({ song }) => !isSectionRow(song))
        .sort((a, b) => {
          const albA = getSongAlbum(a.song) || '\uffff'; // no-album songs sort last
          const albB = getSongAlbum(b.song) || '\uffff';
          if (albA !== albB) return albA < albB ? -1 : 1;
          return a.origIdx - b.origIdx; // stable within an album
        })
    : songs.map((s, i) => ({ song: s, origIdx: i }));

  // For each displayed song, the nearest section label at or before it (so we know
  // when a labeled run — e.g. 2 encore songs — actually ends and plain songs resume).
  let runningSection = null;
  const activeSectionAt = displayList.map(({ song: s }) => {
    const label = getSongSectionLabel(s);
    if (label) runningSection = label === SECTION_END ? null : label;
    return runningSection;
  });
  const isLastOfSection = pos => activeSectionAt[pos] && !isSectionEnd(displayList[pos + 1]?.song) && activeSectionAt[pos] !== (activeSectionAt[pos + 1] ?? null);

  return (
    <div>
      {songs.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          {displayList.map(({ song, origIdx: i }, displayPos) => {
            if (isSectionRow(song)) {
              if (isSectionEnd(song)) return readOnly
                ? <div key={i} aria-hidden="true" style={{ height: 14 }} />
                : <div key={i} onDragOver={e => e.preventDefault()} onDrop={e => dropRow(e, i)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', color: '#9491b8', fontSize: 12 }}>
                  {rowButtons(i)}<span style={{ flex: 1 }}>End section</span>
                  <button type="button" aria-label="Remove section end" onClick={() => save(songs.filter((_, index) => index !== i))} style={{ color: '#fda4af', background: 'none', border: 0, padding: 8 }}>×</button>
                </div>;
              const isMent = sectionLabelCategory(song.label, song.sectionCategory) === 'ments';
              const isLocation = song.sectionCategory === 'location';
              const locationRange = !readOnly && isLocation ? locationNoteRange(songs, i) : null;
              if (readOnly && setlistView[sectionLabelCategory(song.label, song.sectionCategory)] === false) return null;
              const plain = isLocation || (readOnly && isMent);
              return <div key={`section-${i}`} onDragOver={e => { if (!readOnly) e.preventDefault(); }} onDrop={e => dropRow(e, i)} style={{ display: 'flex', alignItems: 'center', gap: 6, rowGap: isMent ? 2 : 6, flexWrap: 'wrap', padding: isLocation ? 0 : plain ? '0 0 0 26px' : '8px', margin: '14px 0 8px', borderRadius: 8, background: plain ? 'transparent' : '#211b33', color: plain ? '#aaa4c5' : '#c4b5fd' }}>
                {!readOnly && rowButtons(i)}
                {readOnly ? <strong style={{ fontFamily: "'Syne', sans-serif", fontSize: 13 }}>{song.label}</strong> : <>
                  <input aria-label={`Section heading ${i + 1}`} defaultValue={song.label} key={`${i}-${song.label}`} onBlur={e => { const label = e.target.value.trim(); if (label && label !== song.label) save(songs.map((s, j) => j === i ? { ...s, label } : s)); else e.target.value = song.label; }} style={{ ...inputStyle, minWidth: 80, width: 0, fontSize: 13 }} />
                  <button type="button" aria-label={`I cried during ${song.label}`} aria-pressed={song.cried === true} title="I cried" onClick={() => save(songs.map((s, j) => j === i ? { ...s, cried: !s.cried } : s))} style={{ flexShrink: 0, color: song.cried ? '#93c5fd' : '#9491b8', background: song.cried ? '#25334a' : 'none', border: '1px solid currentColor', borderRadius: 8, padding: '6px 8px', cursor: 'pointer' }}>💧</button>
                  <button type="button" aria-label={`Delete section ${song.label}`} onClick={() => save(songs.filter((_, j) => j !== i))} style={{ color: '#fda4af', background: 'none', border: 0, padding: 8 }}>×</button>
                </>}
                {!readOnly && <label style={{ flexBasis: '100%', fontSize: 12, color: '#aaa4c5', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={isLocation} onChange={e => save(songs.map((row, index) => index === i ? { ...row, sectionCategory: e.target.checked ? 'location' : undefined } : row))} style={{ accentColor: '#a78bfa' }} /> Location note
                </label>}
                {locationRange && <label style={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  End after
                  <select aria-label={`End location note ${song.label} after`} value={locationRange.endAfter ?? ''} disabled={!locationRange.songIndexes.length}
                    onChange={e => save(setLocationNoteEnd(songs, i, e.target.value === '' ? null : Number(e.target.value)))}
                    style={{ ...inputStyle, minWidth: 0, minHeight: 44, fontSize: 16 }}>
                    <option value="">{locationRange.songIndexes.length ? 'No explicit end' : 'Add a song after this note'}</option>
                    {locationRange.songIndexes.map(index => <option key={index} value={index}>{index + 1 - songs.slice(0, index).filter(isSectionRow).length}. {getSongName(songs[index])}</option>)}
                  </select>
                </label>}
                {readOnly && song.cried && <span title="I cried" aria-label="I cried">💧</span>}
                {isMent && (readOnly
                  ? song.sectionNote && <div style={{ flexBasis: '100%', fontSize: 12, lineHeight: 1.5, fontStyle: 'italic', color: '#a5a3b1', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{song.sectionNote}</div>
                  : <textarea aria-label={`What did they talk about during ${song.label}?`} placeholder="What did they talk about?" defaultValue={song.sectionNote || ''} key={`section-note-${i}-${song.label}`} maxLength={2000} rows={2} onBlur={e => { const sectionNote = e.target.value.trim(); if (sectionNote !== (song.sectionNote || '')) save(songs.map((s, j) => j === i ? { ...s, sectionNote } : s)); }} style={{ ...inputStyle, flexBasis: '100%', minWidth: 0, fontSize: 16, resize: 'vertical' }} />)}
                {song.cried && (readOnly
                  ? song.criedNote && <div style={{ flexBasis: '100%', fontSize: 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{song.criedNote}</div>
                  : <input aria-label={`Why I cried during ${song.label}`} placeholder="Optional memory — what moved you?" defaultValue={song.criedNote || ''} key={`cried-note-${i}-${song.label}`} maxLength={1000} onBlur={e => { const criedNote = e.target.value.trim(); if (criedNote !== (song.criedNote || '')) save(songs.map((s, j) => j === i ? { ...s, criedNote } : s)); }} style={{ ...inputStyle, flexBasis: '100%', minWidth: 0 }} />)}
              </div>;
            }
            const name = getSongName(song);
            const info = getSongInfo(song);
            const cover = getSongCover(song);
            const known = getSongKnown(song);
            const guests = songGuestNames(song);
            const guestChoices = !readOnly && editPanelIdx === i ? uniqueGuestNames([...guestOptions, ...guests]) : [];
            const varies = getSongVaries(song);
            const sectionLabel = getSongSectionLabel(song);
            const isIntroLike = sectionLabel === 'INTRO'; // e.g. SKZ Anthem — iconic, but not really "a song" in the counted sense
            const sectionCategoryOverride = getSongSectionCategory(song);
            const album = getSongAlbum(song);
            const prevAlbum = displayPos > 0 ? getSongAlbum(displayList[displayPos - 1].song) : undefined;
            const showAlbumHeader = readOnly && setlistView.albums && album && album !== prevAlbum;
            return (
              <div key={`${name}-${i}-${displayPos}`} onDragOver={e => { if (!readOnly) e.preventDefault(); }} onDrop={e => dropRow(e, i)}>
                {showAlbumHeader && (
                  <div style={{ fontSize: 9, color: '#8b7fb0', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.05em', margin: displayPos === 0 ? '0 0 6px' : '14px 0 6px' }}>{album}</div>
                )}
                {sectionLabel && sectionLabel !== SECTION_END && (!readOnly || setlistView[sectionLabelCategory(sectionLabel, sectionCategoryOverride)] !== false) && (() => {
                  const cat = sectionLabelCategory(sectionLabel, sectionCategoryOverride);
                  const niceLabel = sectionLabel.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
                  // These are the intended colors as they should actually LOOK, regardless
                  // of light mode or color theme — compensate() computes the real source
                  // color needed so it renders correctly after the user's active filter
                  // (light mode + accent theme both apply hue-shifting CSS filters, so a
                  // fixed hex chosen for the raw dark theme can render completely wrong).
                  const compensate = colorForDisplayFilter(settings);
                  // Encore and Surprise/Acoustic-Session are the same kind of segment
                  // conceptually — the low-key, crowd-interactive part of the show that
                  // often contains the rotating/surprise songs — so they share one color.
                  const targetColors = { ments: '#4a4870', surprise: '#b91c1c', encore: '#b91c1c', other: '#8b7fb0' };
                  const color = compensate(targetColors[cat] || targetColors.other);
                  // One consistent treatment for every kind of section header — bold
                  // word, no lines, in the display font (Syne) so it reads as a header
                  // rather than blending into the DM Sans song names below it.
                  return (
                    <div style={{ margin: '10px 0 8px', color, fontSize: 12, fontFamily: "'Syne', sans-serif", fontWeight: 800 }}>
                      {niceLabel}
                    </div>
                  );
                })()}
              <div style={{
                marginBottom: editPanelIdx === i ? 8 : (info || cover ? 6 : 4),
                ...(isLastOfSection(displayPos) ? { paddingBottom: 10, marginBottom: (editPanelIdx === i ? 8 : (info || cover ? 6 : 4)) + 10, borderBottom: '1px solid #1a1a2e' } : {}),
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  {!readOnly && rowButtons(i)}
                  <span style={{ color: '#9491b8', fontSize: 10, fontFamily: "'DM Mono', monospace", width: 18, textAlign: 'right', flexShrink: 0, paddingTop: 2 }}>{isIntroLike ? '' : songs.slice(0, i + 1).filter(row=>!isSectionRow(row)).length}</span>
                  <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                      <span style={{ color: isIntroLike ? '#6b6a8f' : '#c4c2f0', fontSize: isIntroLike ? 11 : 13, fontStyle: isIntroLike ? 'italic' : 'normal', fontWeight: varies ? 700 : 400, ...(song?.type === 'medley' ? {fontFamily: "'DM Mono', monospace",fontSize:9,fontWeight:500,color:'#9491b8',letterSpacing:'0.1em',textTransform:'uppercase',lineHeight:1.5} : {}) }}>{song?.type === 'medley' ? 'Mashup of' : name}</span>
                      {song?.type !== 'medley' && song?.spotifyId && <span title="Linked to Spotify" style={{ color: '#1DB954', fontSize: 9, lineHeight: 1 }}>●</span>}
                      {(criedSong !== undefined ? criedSong : concert.criedSong) === name && <span title="Cried during this song" style={{ fontSize: 11, lineHeight: 1 }}>💧</span>}
                    </div>
                    {readOnly&&<PerformanceDetails song={song} readOnly />}
                    {info && (!readOnly || setlistView.notes) && <div style={{ color: '#8b89ab', fontSize: 11, fontFamily: "'DM Sans', sans-serif", fontStyle: 'italic', marginTop: 1 }}>"{info}"</div>}
                    {cover && (!readOnly || setlistView.covers) && <div style={{ color: '#22d3ee', fontSize: 10, fontFamily: "'DM Mono', monospace", marginTop: 1, display: 'flex', alignItems: 'center', gap: 4 }}><span>♺</span>{typeof cover === 'string' ? `${cover} cover` : 'cover'}</div>}
                    {guests.length > 0 && (
                      <div style={{ color: '#22d3ee', fontSize: 11, marginTop: 2 }}>
                        with {guests.map((guest, index) => (
                          <span key={guest}>
                            {index > 0 && ', '}
                            {onArtistClick
                              ? <button type="button" onClick={() => onArtistClick(guest)} style={{ background: 'none', border: 0, color: 'inherit', padding: 0, font: 'inherit', cursor: 'pointer', textDecoration: 'underline', maxWidth: '100%', overflowWrap: 'anywhere' }}>{guest}</button>
                              : guest}
                          </span>
                        ))}
                      </div>
                    )}
                    {settings.showKnownMarkers && known !== null && (
                      <div style={{ color: known ? '#34d399' : '#a78bfa', fontSize: 10, fontFamily: "'DM Mono', monospace", marginTop: 1 }}>{known ? '✓ knew it' : '✨ discovered live'}</div>
                    )}
                  </div>
                  {!readOnly && (
                    <button
                      onClick={() => {
                        if (editPanelIdx === i) { setEditPanelIdx(null); }
                        else {
                          setEditPanelIdx(i);
                          setNoteInput(info || ''); setCoverInput(typeof cover === 'string' ? cover : '');
                        }
                      }}
                      style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 6, color: (info || cover || sectionLabel || guests.length || varies || editPanelIdx === i) ? '#a78bfa' : '#4a4870', cursor: 'pointer', fontSize: 10, padding: '3px 8px', fontFamily: "'DM Mono', monospace" }}
                    >{editPanelIdx === i ? 'Done' : 'Edit'}</button>
                  )}
                  {!readOnly && <button onClick={() => save(songs.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, padding: 0, lineHeight: 1, paddingTop: 2 }}>×</button>}
                </div>
                {!readOnly && editPanelIdx === i && (
                  <div style={{ marginTop: 8, padding: 12, background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <PerformanceDetails song={song} onChange={value=>save(songs.map((row,index)=>index===i?value:row))} />
                    <div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Note</div>
                      <input aria-label="e.g. switched lyrics, acoustic version…"
                        value={noteInput} onChange={e => setNoteInput(e.target.value)} onBlur={() => applyNote(i, noteInput)}
                        placeholder="e.g. switched lyrics, acoustic version…"
                        style={{ width: '100%', background: '#13131f', border: '1px solid #2e2e50', borderRadius: 7, color: '#c4c2f0', padding: '7px 10px', fontFamily: "'DM Mono', monospace", fontSize: 12, boxSizing: 'border-box' }}
                      />
                    </div>
                    <div style={{ position: 'relative' }}>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Cover of</div>
                      <input aria-label="Original artist, if this is a cover…"
                        value={coverInput} onChange={e => setCoverInput(e.target.value)} onBlur={() => { if (coverInput.trim() !== (typeof cover === 'string' ? cover : '')) applyCover(i, coverInput.trim() || null); }}
                        placeholder="Original artist, if this is a cover…"
                        style={{ width: '100%', background: '#13131f', border: '1px solid #2e2e50', borderRadius: 7, color: '#c4c2f0', padding: '7px 10px', fontFamily: "'DM Mono', monospace", fontSize: 12, boxSizing: 'border-box' }}
                      />
                      {coverSuggestions.length > 0 && (
                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#13131f', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 20, overflow: 'hidden', marginTop: 2 }}>
                          {coverSuggestions.map(a => (
                            <button key={a} onMouseDown={e => e.preventDefault()} onClick={() => { setCoverInput(a); applyCover(i, a); }} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px solid #1a1a2e', color: '#c4c2f0', padding: '7px 10px', fontFamily: "'DM Sans', sans-serif", fontSize: 12, cursor: 'pointer' }}>{a}</button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div role="group" aria-label="Guest featured on this song">
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Guest featured on this song</div>
                      {guestChoices.length ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {guestChoices.map(guest => {
                            const selected = guests.some(name => name.toLowerCase() === guest.toLowerCase());
                            return <button key={guest} type="button" aria-pressed={selected} onClick={() => toggleGuest(i, guest)}
                              style={{ border: `1px solid ${selected ? '#a78bfa' : '#2e2e50'}`, borderRadius: 99, padding: '6px 11px', minHeight: 32, background: selected ? '#2a1f48' : '#13131f', color: selected ? '#ddd6fe' : '#c4c2f0', fontSize: 12, cursor: 'pointer' }}>
                              {selected && <span aria-hidden="true">✓ </span>}{guest}
                            </button>;
                          })}
                        </div>
                      ) : <div style={{ color: '#9491b8', fontSize: 11 }}>Add a guest in Overview to select them here.</div>}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, paddingTop: 2 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#8b89ab', cursor: 'pointer' }}>
                        <input type="checkbox" checked={(criedSong !== undefined ? criedSong : concert.criedSong) === name} onChange={e => onSetCriedSong && onSetCriedSong(e.target.checked ? name : null)} style={{ accentColor: '#ef4444' }} disabled={!onSetCriedSong} />
                        💧 Cried here
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#8b89ab', cursor: 'pointer' }}>
                        <input type="checkbox" checked={varies} onChange={() => applyVaries(i)} style={{ accentColor: '#ef4444' }} />
                        🔀 Changes nightly
                      </label>
                      {settings.showKnownMarkers && (
                        <>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#8b89ab', cursor: 'pointer' }}>
                            <input type="checkbox" checked={known === true} onChange={() => applyKnown(i, true)} style={{ accentColor: '#34d399' }} />
                            ✓ Knew it already
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#8b89ab', cursor: 'pointer' }}>
                            <input type="checkbox" checked={known === false} onChange={() => applyKnown(i, false)} style={{ accentColor: '#a78bfa' }} />
                            ✨ Discovered live
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
              </div>
            );
          })}
        </div>
      )}

      {!readOnly && (
        <>
          {fetchState === 'error' && (
            <div style={{ marginBottom: 8, fontSize: 11, color: '#f472b6', fontFamily: "'DM Mono', monospace" }}>
              {errorMsg[fetchError] || fetchError || "Couldn't fetch the setlist. Check the link and your connection, then try again."}
              <button onClick={() => setFetchState('idle')} style={{ marginLeft: 8, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer' }}>dismiss</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input aria-label="Paste setlist.fm show URL…" value={urlInput} onChange={e => setUrlInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && urlInput && fetchByUrl()} placeholder="Paste setlist.fm show URL…" style={inputStyle} />
            <button onClick={fetchByUrl} disabled={!urlInput.trim() || fetchState === 'loading'} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '0 12px', cursor: 'pointer', opacity: !urlInput.trim() ? 0.4 : 1 }}>
              {fetchState === 'loading' ? '…' : 'Import'}
            </button>
          </div>
          <div role="group" aria-label="New setlist row" style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            {['song', 'section', 'medley'].map(type => <button key={type} type="button" aria-pressed={newRowType === type} onClick={() => setNewRowType(type)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #51416e', background: newRowType === type ? '#a78bfa' : '#13131f', color: newRowType === type ? '#0c0c14' : '#c4b5fd' }}>+ {type === 'song' ? 'Song' : type === 'medley' ? 'Medley' : 'Section'}</button>)}
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <select aria-label="Insert setlist row position" value={insertAt} onChange={e => setInsertAt(e.target.value)} style={{ ...inputStyle, minWidth: 0 }}>
              <option value="end">At the end</option><option value="0">At the beginning</option>
              {songs.map((s, i) => <option key={i} value={String(i + 1)}>After {isSectionEnd(s) ? 'section end' : isSectionRow(s) ? s.label : getSongName(s)}</option>)}
            </select>
            <button type="button" onClick={() => insertRow({ type: 'section', label: SECTION_END })} style={{ ...inputStyle, flex: 'none', color: '#a78bfa' }}>End section</button>
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input aria-label={newRowType === 'section' ? 'New section label' : 'New song title'} value={songInput} onChange={e => setSongInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSong(); } }} placeholder={newRowType === 'section' ? 'e.g. Act II, Acoustic, Encore…' : 'Song title…'} style={{ ...inputStyle, minWidth: 0 }} />
            <button type="button" onClick={addSong} disabled={!songInput.trim()} style={{ background: 'none', border: '1px solid #51416e', borderRadius: 6, color: '#a78bfa', fontSize: 12, padding: '0 12px', cursor: 'pointer' }}>Add</button>
          </div>
          <a href={searchUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: 'var(--text-muted)', textDecoration: 'none', fontFamily: "'DM Mono', monospace" }}>
            Find on setlist.fm ↗
          </a>
        </>
      )}
    </div>
  );
}

// Fills in the array fields the edit form expects to be able to .map over, and
// migrates legacy shapes forward. Call this before seeding form state from a
// stored concert — the DB normalizer in useSupabase.js covers reads, this covers
// the extra fields only the form touches.
function normalizeConcertForm(concert) {
  // Shows logged before the itemized-tickets feature existed only have the old
  // single `ticketPrice` field. Without this, the edit form's Tickets list looks
  // empty even though a price was recorded — migrate it into one visible row.
  const hasItemizedTickets = Array.isArray(concert.tickets) && concert.tickets.length > 0;
  const tickets = hasItemizedTickets ? concert.tickets : (concert.ticketPrice ? [{ name: 'Ticket', price: concert.ticketPrice }] : []);
  return {
    ...concert,
    setlist: concert.type === 'festival' ? concert.setlist : placeLegacyGuests(concert.setlist, concert.supportSetlists, overviewGuests(concert)).rows,
    friends: Array.isArray(concert.friends) ? concert.friends : [],
    support: Array.isArray(concert.support) ? concert.support : [],
    merch: Array.isArray(concert.merch) ? concert.merch : [],
    otherCosts: Array.isArray(concert.otherCosts) ? concert.otherCosts : [],
    ticketAddons: Array.isArray(concert.ticketAddons) ? concert.ticketAddons : [],
    acts: Array.isArray(concert.acts) ? concert.acts : [],
    tickets,
  };
}

// Full-screen page for one show: read view, inline edit form, setlists, photo,
// merch/ticket costs, and the shareable "receipt" image.
// * Read and edit are the same component, flipped by the `editing` flag, so the
// * two can never drift out of sync about which fields exist.
// * `concerts` (the whole library) is needed as well as `concert` because the page
// * shows cross-references — other nights of the same tour, other times you saw
// * this artist — which can't be computed from one row.
// * `onNavigate` / `onOpenOther` hand control back up to ConcertTracker so tapping
// * an artist, venue or friend here can switch tabs; this component never routes.
function ConcertDetail({ concert, concerts = [], onClose, onSave, settings = {}, onUpdateSetting = null, onUpdateSettings = null, friends = [], onDelete, onNotify = () => {}, allArtists = [], photosEnabled = false, ticketAccount = 'guest', performerScope = 'all', startLog = false, startTab = 'general', onNavigate = () => {}, onOpenOther = null }) {
  useBackButton(onClose);
  const merchCategories = settings.merchCategories || ["T-shirt","Hoodie","Crewneck","Tote bag","Poster","Hat / Cap","Other"];
  const [editing, setEditing] = useState(false);
  const [editorTab, setEditorTab] = useState('show');
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptSections, setReceiptSections] = useState(['general', 'setlist']);
  const [receiptSort, setReceiptSort] = useState('performed');
  const [receiptFilter, setReceiptFilter] = useState('all');
  const [receiptCosts, setReceiptCosts] = useState(['tickets']);
  const [receiptColour,setReceiptColour]=useState('light');
  const receiptPalette={light:{bg:'#f4f1e8',text:'#2a2a2a',muted:'#706b62',line:'#aaa396',accent:'#85521c'},dark:{bg:'#17172a',text:'#e2e0ff',muted:'#a5a0bf',line:'#514a66',accent:'#c4a7ff'},purple:{bg:'#eee7fa',text:'#30213f',muted:'#766184',line:'#b9a4ca',accent:'#7b3fac'},blue:{bg:'#e5effa',text:'#192f49',muted:'#536e88',line:'#99b2ce',accent:'#245e9b'}}[receiptColour];
  const setlistPerformers = useMemo(() => concertSetlistPerformers(concert), [concert]);
  const hasSupportSongs = setlistPerformers.some(p => p.role === 'support' && p.songs.some(row => !isSectionRow(row)));
  const hasGuestSongs = setlistPerformers.some(p => p.songs.some(row => songGuestNames(row).length > 0));
  const hasHeadlinerSongs = setlistPerformers.some(p => p.role === 'headliner' && p.songs.some(row => !isSectionRow(row)));
  const availableSetlistScopes = {
    all: true, headliner: hasHeadlinerSongs && hasSupportSongs, support: hasSupportSongs,
    guests: hasGuestSongs, 'support-guests': hasSupportSongs && hasGuestSongs,
  };
  const setlistScopes = SETLIST_SCOPES.filter(([id]) => availableSetlistScopes[id]);
  const exportFilter = availableSetlistScopes[performerScope] ? performerScope : 'all';
  const activeReceiptFilter = setlistScopes.some(([id]) => id === receiptFilter) ? receiptFilter : 'all';
  const receiptGroups = showReceipt ? filterSetlistPerformers(setlistPerformers, activeReceiptFilter)
    .filter(p => p.songs.some(row => !isSectionRow(row)))
    .map(p => ({ ...p, songs: receiptSetlistRows(p.songs, receiptSort) })) : [];
  const showReceiptPerformers = receiptGroups.length > 1 || receiptGroups[0]?.role === 'support';
  const receiptRef = useRef(null);
  const [headerElevated, setHeaderElevated] = useState(false);
  const [detailTab, setDetailTab] = useState(startTab);
  const [ticketView, setTicketView] = useState(null);
  const [postShowOpen,setPostShowOpen] = useState(startLog);
  useBackButton(() => setPostShowOpen(false),postShowOpen);
  useEffect(() => { setDetailTab(startTab); setTicketView(null); }, [concert.id, startTab]);
  const goBackFromDetail = () => detailTab === 'general' ? onClose() : setDetailTab('general');
  useBackButton(goBackFromDetail, detailTab !== 'general');
  useBackButton(() => setTicketView(null), detailTab === 'tickets' && ticketView !== null && !editing);
  const [setlistView, setSetlistViewState] = useState(() => ({ notes: true, albums: false, ments: true, encore: true, surprise: true, headers: true, covers: true, ...(settings.setlistView || {}) }));
  const setSetlistView = updater => setSetlistViewState(prev => {
    const next = typeof updater === 'function' ? updater(prev) : updater;
    if (onUpdateSettings) onUpdateSettings({ ...settings, setlistView: next });
    else if (onUpdateSetting) onUpdateSetting('setlistView', next);
    return next;
  });
  const [setlistSort, setSetlistSortState] = useState(settings.setlistSort || 'night'); // 'night' = performance order, 'album' = grouped by album
  const setSetlistSort = mode => {
    setSetlistSortState(mode);
    if (onUpdateSettings) onUpdateSettings({ ...settings, setlistSort: mode });
    else if (onUpdateSetting) onUpdateSetting('setlistSort', mode);
  };
  const [setlistViewOpen, setSetlistViewOpen] = useState(false);
  const toggleSetlistView = key => setSetlistView(v => ({ ...v, [key]: !v[key] }));
  // { value, settingsKey, label } — a value typed fresh on this show, offered for saving to Settings.
  const [pendingTag, setPendingTag] = useState(null);
  const [form, setForm] = useState(() => normalizeConcertForm(concert));
  useEffect(() => { setForm(normalizeConcertForm(concert)); setEditing(false); }, [concert.id]);
  const photoInputRef = useRef(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  // * Files to remove from storage once the edit is actually saved. Deleting on tap
  // * would leave the show pointing at a missing file if you then backed out, so the
  // * removal is queued here and only flushed after onSave succeeds — and dropped
  // * entirely if you cancel. Replacing a photo needs no entry: uploads use the same
  // * deterministic path (userId/concertId.jpg) with upsert, so the old file is
  // * overwritten rather than orphaned.
  const pendingPhotoDeletes = useRef([]);
  const cancelEditing = () => {
    pendingPhotoDeletes.current = [];
    setEditing(false);
  };
  useBackButton(cancelEditing, editing);
  const [friendInput, setFriendInput] = useState('');
  const [supportInput, setSupportInput] = useState('');
  const [supportRole, setSupportRole] = useState('support');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [spotifyMatcher, setSpotifyMatcher] = useState(null);

  const update = (key, val) => setForm(f => { const next = { ...f, [key]: val }; return ['criedSong', 'setlist', 'supportSetlists'].includes(key) ? withCriedTag(next) : next; });

  const toggleFriend = (name) => {
    setForm(f => ({
      ...f,
      friends: f.friends.includes(name)
        ? f.friends.filter(x => x !== name)
        : [...f.friends, name],
      solo: false
    }));
  };

  const addCustomFriend = () => {
    const entered = friendInput.trim();
    if(!entered)return;
    const name=[...friends,...form.friends,...concerts.flatMap(getFriends)].find(n=>n.toLowerCase()===entered.toLowerCase())||entered;
    if(form.friends.includes(name)){setFriendInput('');return;}
    setForm(f => ({ ...f, friends: [...f.friends, name], solo: false }));
    setFriendInput('');
  };

  const addMerchItem = () => {
    const defaultCat = (settings.merchCategories || ["T-shirt"])[0];
    setForm(f => ({ ...f, merch: [...(f.merch || []), { item: defaultCat, price: "" }] }));
  };

  const updateMerch = (idx, key, val) => {
    setForm(f => {
      const m = [...(f.merch || [])];
      m[idx] = { ...m[idx], [key]: val };
      return { ...f, merch: m };
    });
  };

  const removeMerch = (idx) => {
    setForm(f => ({ ...f, merch: (f.merch || []).filter((_, i) => i !== idx) }));
  };

  const otherCostCategories = settings.otherCostCategories || ["Transport", "Food & drinks", "Hotel", "Parking", "Merch (other)", "Other"];
  const addOtherCost = () => {
    setForm(f => ({ ...f, otherCosts: [...(f.otherCosts || []), { name: otherCostCategories[0], price: "" }] }));
  };
  const updateOtherCost = (idx, key, val) => {
    setForm(f => {
      const c = [...(f.otherCosts || [])];
      c[idx] = { ...c[idx], [key]: val };
      return { ...f, otherCosts: c };
    });
  };
  const removeOtherCost = (idx) => {
    setForm(f => ({ ...f, otherCosts: (f.otherCosts || []).filter((_, i) => i !== idx) }));
  };

  const addSupport = (role = supportRole) => {
    const t = supportInput.trim();
    if (!t || form.support.some(act => getSupportName(act).toLowerCase() === t.toLowerCase())) return;
    setForm(f => ({ ...f, support: [...f.support, { name: t, role }] }));
    setSupportInput('');
  };
  const removeSupport = (s) => setForm(f => ({ ...f, support: (f.support || []).filter(x => getSupportName(x) !== getSupportName(s)) }));

  const handleShare = async () => {
    const genres = getGenres(concert);
    const ticketItems = (concert.tickets && concert.tickets.length > 0)
      ? concert.tickets.filter(t => t.price).map(t => [t.name || "Ticket", parseFloat(t.price) || 0])
      : concert.ticketPrice ? [[concert.ticketType ? `Ticket (${concert.ticketType})` : "Ticket", parseFloat(concert.ticketPrice) || 0]] : [];
    const merchItems = (concert.merch || []).filter(m => m.price).map(m => [m.item || "Item", parseFloat(m.price) || 0]);
    const otherCostItems = (concert.otherCosts || []).filter(c => c.price).map(c => [c.name || "Other", parseFloat(c.price) || 0]);
    const travelItems = (concert.travelCost ? [["Travel", parseFloat(concert.travelCost) || 0]] : []);
    const moneyLines = [...(receiptCosts.includes('tickets') ? ticketItems : []), ...(receiptCosts.includes('merch') ? merchItems : []), ...(receiptCosts.includes('other') ? otherCostItems : []), ...(receiptCosts.includes('travel') ? travelItems : [])];
    const total = moneyLines.reduce((s, [, v]) => s + v, 0);

    const header = [
      `🎤 ${concert.artist}${concert.tour ? ` — ${concert.tour}` : ''}`,
      concert.type === 'festival' ? '🎪 Festival' : null,
      `📅 ${formatDate(concert.date)}`,
      isOnline(concert)
        ? `💻 ${formatOnlineLocation(concert)}`
        : `📍 ${concert.venue}${concert.room ? ` · ${concert.room}` : ''}, ${concert.city}${concert.country ? `, ${concert.country}` : ''}`,
    ];
    const generalLines = [
      ...memberLineupLines(concert),
      genres.length > 0 ? `🎵 ${genres.join(', ')}` : null,
      getFriends(concert).length > 0 ? `👥 w. ${getFriends(concert).join(', ')}` : '👤 solo',
      concert.rating ? `${'★'.repeat(concert.rating)}${'☆'.repeat((settings.ratingSystem || 5) - concert.rating)}` : null,
      ...(receiptSections.includes('financial') && receiptCosts.length === 1 ? moneyLines.map(([label,amount])=>`${label}: €${amount.toFixed(2)}`) : []),
      concert.favorite ? '★ all-time fave' : null,
      concert.type === 'festival' && (concert.acts || []).length > 0 ? `🎪 Lineup: ${concert.acts.map(a => a.name).filter(Boolean).join(', ')}` : null,
    ];
    const financialLines = [
      moneyLines.length > 0 && receiptCosts.length > 1 ? '💶 Costs:' : null,
      ...moneyLines.map(([label, amount]) => `  ${label}: €${amount.toFixed(2)}`),
      moneyLines.length > 0 && receiptCosts.length > 1 ? `  Total: €${total.toFixed(2)}` : null,
    ];
    const setlistLines = receiptGroups.length ? [
      '🎶 Setlist:',
      ...receiptGroups.flatMap(({ name, songs }) => {
        let position = 0;
        return [
          ...(showReceiptPerformers ? [name] : []),
          ...songs.flatMap(song => {
            if (isSectionEnd(song)) return [''];
            if (isSectionRow(song)) return [song.sectionCategory === 'location' ? '  ' + song.label : '  — ' + song.label + ' —', ...(song.sectionNote ? ['  ' + song.sectionNote] : [])];
            const info = getSongInfo(song), cover = getSongCover(song);
            const title = song?.type === 'medley' ? 'Mashup of' : getSongName(song);
            const guests = songGuestNames(song);
            const credit = guests.length ? ' · with ' + guests.join(', ') : '';
            const coverText = cover ? ' (' + (typeof cover === 'string' ? cover + ' cover' : 'cover') + ')' : '';
            const parts = song?.type === 'medley' ? (song.parts || []).map(part => '      · ' + getSongName(part) + (getSongInfo(part) ? ' — ' + getSongInfo(part) : '')) : [];
            return ['  ' + ++position + '. ' + title + coverText + credit + (info ? ' — ' + info : ''), ...parts];
          }),
        ];
      }),
    ] : [];

    const sections = {general: generalLines, financial: financialLines, setlist: setlistLines, notes: [concert.criedSong ? 'Cried: '+concert.criedSong : null, concert.notes || null]};
    const lines = [...header, ...['general','financial','setlist','notes'].filter(id=>receiptSections.includes(id) && !(id==='financial' && receiptSections.includes('general') && receiptCosts.length===1)).flatMap(id=>['',...sections[id]])];

    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(lines.filter(l => l !== null).join('\n'));
      onNotify('Copied share text');
    } catch {
      onNotify('Could not copy text. Allow clipboard access and try again.');
    }
  };

  const handleCopyImage = async () => {
    if (!receiptRef.current) return;
    try {
      await document.fonts?.ready;
      const node = receiptRef.current;
      const canvas = await html2canvas(node, { backgroundColor: receiptPalette.bg, scale: 2, height: node.scrollHeight, windowHeight: Math.max(window.innerHeight,node.scrollHeight), onclone: doc => {
        const copy = doc.querySelector('[data-show-receipt]');
        if (!copy) return;
        copy.style.clipPath = 'none';
        copy.style.setProperty('filter','none','important');
        for (let parent=copy.parentElement; parent; parent=parent.parentElement) { parent.style.overflow='visible'; parent.style.maxHeight='none'; parent.style.filter='none'; }
      } });
      canvas.toBlob(async blob => {
        if (!blob) { onNotify('Could not create image', 'error'); return; }
        try {
          await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
          onNotify('Copied as image');
        } catch {
          // Clipboard image write not supported (e.g. Firefox) — fall back to a download
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `${concert.artist}-${concert.date}.png`.replace(/\s+/g, '-');
          a.click();
          URL.revokeObjectURL(url);
          onNotify('Image downloaded');
        }
      }, 'image/png');
    } catch {
      onNotify('Could not create image', 'error');
    }
  };

  const [exportingPlaylist, setExportingPlaylist] = useState(false);
  const handleExportPlaylist = async (songs, performerName) => {
    const trackIds = songs.filter(s => s?.spotifyId).map(s => `spotify:track:${s.spotifyId}`);
    if (trackIds.length === 0) { onNotify('No Spotify-linked songs to export', 'error'); return; }
    setExportingPlaylist(true);
    try {
      const token = await getValidSpotifyToken(settings, onUpdateSettings || (async () => {}));
      if (!token) throw new Error('no token');
      const meRes = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: `Bearer ${token}` } });
      if (!meRes.ok) throw new Error('me failed');
      const me = await meRes.json();
      const plName = `${performerName} — ${formatDate(concert.date)}`;
      const plRes = await fetch(`https://api.spotify.com/v1/users/${me.id}/playlists`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: plName, description: `Setlist from ${performerName} at ${concert.venue || concert.city || ''}, via settracker`, public: false }),
      });
      if (!plRes.ok) throw new Error('playlist create failed');
      const playlist = await plRes.json();
      const addRes = await fetch(`https://api.spotify.com/v1/playlists/${playlist.id}/tracks`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ uris: trackIds }),
      });
      if (!addRes.ok) throw new Error('add tracks failed');
      onNotify(`Saved "${plName}" to Spotify`);
      if (playlist.external_urls?.spotify) window.open(playlist.external_urls.spotify, '_blank');
    } catch {
      onNotify('Could not create Spotify playlist — check your Spotify connection in Settings', 'error');
    } finally {
      setExportingPlaylist(false);
    }
  };

  const allFriendChoices = [...new Set([...friends, ...form.friends,...concerts.flatMap(getFriends)])].sort();
  const recentFriends=[...new Set([...concerts].filter(c=>c.id!==concert.id && !c.wishlist && (c.endDate||c.date)<localDay()).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).flatMap(getFriends))].slice(0,5);
  const visibleFriends=friendInput.trim()?allFriendChoices.filter(name=>name.toLowerCase().includes(friendInput.trim().toLowerCase())):recentFriends;
  const exactFriend=allFriendChoices.find(name=>name.toLowerCase()===friendInput.trim().toLowerCase());
  const isFestival = concert.type === "festival";
  const online = isOnline(concert);
  const past = (concert.endDate || concert.date) < localDay();
  useEffect(() => {
    if (detailTab !== 'tickets' || past) setTicketView(null);
    if (past && (detailTab === 'tickets' || detailTab === 'timetable')) setDetailTab('general');
  }, [past, detailTab]);

  const labelStyle = { fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontFamily: "'DM Mono',monospace", textTransform: "uppercase", letterSpacing: "0.08em" };

  const inputStyle = {
    width: "100%", background: "#13131f", border: "1px solid #2a4a3a",
    borderRadius: 8, color: "#c4c2f0", padding: "8px 12px",
    fontFamily: "'DM Mono', monospace", fontSize: 13, boxSizing: "border-box"
  };

  const sec = (label) => (
    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>{label}</div>
  );
  const detailCard = { background: "#13131f", border: "1px solid #1f1f35", borderRadius: 10, padding: "14px" };
  const editTimetable = () => { setForm(normalizeConcertForm(concert)); setEditorTab('timetable'); setEditing(true); };
  const editTickets = () => { setForm(normalizeConcertForm(concert)); setEditorTab('tickets'); setEditing(true); };

  if (!editing) {
    const langs = Array.isArray(concert.language) ? concert.language : concert.language ? [concert.language] : [];
    const artistPhotoKey = !concert.wishlist && !past && Object.keys(settings.artistPhotos || {}).find(name => name.toLowerCase() === (concert.artist || '').toLowerCase());
    const artistPhoto = settings.artistPhotos?.[artistPhotoKey];
    const upcomingPhoto = artistPhoto || concert.photo;
    const upcomingPhotoPosition = artistPhoto ? settings.artistPhotoPos?.[artistPhotoKey] : concert.photoPos;
    const merchTotal = (concert.merch || []).reduce((s, m) => s + (parseFloat(m.price) || 0), 0);
    const otherCostsTotal = (concert.otherCosts || []).reduce((s, c) => s + (parseFloat(c.price) || 0), 0);
    const totalCost = ticketTotal(concert) + merchTotal + otherCostsTotal + (parseFloat(concert.travelCost) || 0);
    const companions = getFriends(concert);
    // Ticket sale block for wishlist items
    const ticketSaleBlock = concert.wishlist && concert.ticketSaleAt ? (() => {
      const saleDate = new Date(concert.ticketSaleAt);
      const now = new Date();
      const diff = saleDate - now;
      const isPast = diff < 0;
      const label = isPast ? 'Sale started' : diff < 30*60*1000 ? 'Sale starting soon!' : `Sale in ${diff < 3600000 ? Math.round(diff/60000)+' min' : diff < 86400000 ? Math.round(diff/3600000)+'h' : Math.round(diff/86400000)+'d'}`;
      return (
        <div style={{ margin: '0 0 14px', background: '#0a1a12', border: '1px solid #2a4a3a', borderRadius: 12, padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: '#34d399', fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>🎫 Ticket sale</span>
            <span style={{ fontSize: 10, color: isPast ? '#6b6a8f' : '#4ade80', fontFamily: "'DM Mono', monospace" }}>{label}</span>
          </div>
          <div style={{ fontSize: 12, color: '#c4c2f0', fontFamily: "'DM Mono', monospace" }}>
            {saleDate.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })} · {saleDate.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}
          </div>
          {concert.ticketSaleNote && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{concert.ticketSaleNote}</div>}
          {safeExternalUrl(concert.ticketSaleLink) && <a href={safeExternalUrl(concert.ticketSaleLink)} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: 11, color: '#a78bfa', marginTop: 4, wordBreak: 'break-all' }}>↗ {concert.ticketSaleLink}</a>}
        </div>
      );
    })() : null;

    const statCards = [
      past && { label: "Rating", value: concert.rating ? "★".repeat(Math.min(concert.rating, settings.ratingSystem || 5)) : "—", nav: null },
      ticketTotal(concert) > 0 ? { label: concert.ticketType ? `Ticket · ${concert.ticketType}` : "Ticket", value: `€${ticketTotal(concert).toFixed(2)}`, nav: null } : null,
      companions.length > 0 && { label: "With", value: companions.length === 1 ? companions[0] : `${companions.length} friends`, nav: 'friends' },
      companions.length === 0 && { label: "With", value: concert.solo ? "Solo" : "Not recorded", nav: null },
    ].filter(Boolean);
    return (
      <div onScroll={e => setHeaderElevated(e.currentTarget.scrollTop > 4)} style={{ position: "fixed", inset: 0, background: "#0c0c14", overflowY: "auto", zIndex: 100 }}>
        {/* Header */}
        {/* ! This panel is position:fixed inset:0, and the app runs standalone with a
            ! translucent status bar — without the safe-area inset the Share/Edit
            ! buttons sit underneath the clock and battery icons. */}
        <div className={`glass-header${headerElevated ? ' header-elevated' : ''}`} style={{ position: "sticky", top: 0, borderBottom: "1px solid #1e3028", padding: "16px 20px", paddingTop: "calc(16px + env(safe-area-inset-top, 0px))", display: "flex", alignItems: "center", gap: 12, zIndex: 10 }}>
          <button onClick={goBackFromDetail} aria-label={detailTab === 'general' ? 'Close show' : 'Back to General'} style={{ background: "none", border: "none", color: "#a78bfa", fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1, flexShrink: 0 }}>←</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <button onClick={() => onNavigate({ view: 'artists', artist: concert.artist })} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "#e2e0ff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "left", maxWidth: "100%" }}>{concert.artist} ›</button>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{formatDate(concert.date)}{concert.endDate && concert.endDate !== concert.date ? ` – ${formatDate(concert.endDate)}` : ''} · {online ? formatOnlineLocation(concert) : concert.city}</div>
          </div>
          <button onClick={() => { setReceiptSections(hasHeadlinerSongs || hasSupportSongs ? ['general','setlist'] : ['general']); setReceiptCosts(['tickets']); setReceiptSort(setlistSort === 'album' ? 'album' : 'performed'); setReceiptFilter(exportFilter); setShowReceipt(true); }} style={{ background: "none", border: "1px solid #1f1f35", color: 'var(--text-muted)', borderRadius: 8, padding: "6px 10px", fontSize: 12, cursor: "pointer", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>Share</button>
          <button onClick={detailTab === 'timetable' ? editTimetable : () => { setForm(normalizeConcertForm(concert)); if (detailTab === 'general') setEditorTab('show'); setEditing(true); }} style={{ background: "#1a1a30", border: "1px solid #2e2e50", color: "#a78bfa", borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>Edit</button>
        </div>

        {/* Venue + tour hero */}
        <div style={{ padding: "20px 20px 0" }}>
          {!concert.wishlist && !past && upcomingPhoto && <PhotoImg eager path={upcomingPhoto} pos={upcomingPhotoPosition} variant="detail" style={{width:'100%',height:116,borderRadius:10,marginBottom:14}} />}
          <div style={{ marginBottom: 14 }}>
            {online ? (
              <>
                {concert.tour && <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, color: "#e2e0ff", fontWeight: 800 }}>{concert.tour}</div>}
                <div style={{ fontSize: concert.tour ? 14 : 16, color: "#c4c2f0", fontWeight: 600, marginTop: concert.tour ? 4 : 0 }}>{onlineTypeLabel(concert)}</div>
                {concert.platform && <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>{concert.platform}</div>}
              </>
            ) : (
              <>
                {concert.tour && <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, color: "#e2e0ff", fontWeight: 800, marginBottom: 4 }}>{concert.tour}</div>}
                {concert.venue ? <button onClick={() => onNavigate({ view: 'venues', venue: concert.venue })} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: concert.tour ? 14 : 16, color: "#c4c2f0", fontWeight: 600, textAlign: "left" }}>{concert.venue}{concert.room ? ` · ${concert.room}` : ""} ›</button> : <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Venue to be confirmed</div>}
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>{[concert.city, concert.country].filter(Boolean).join(', ')}</div>
              </>
            )}
          </div>

          {/* Tabs */}
          {!concert.wishlist && <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
            {(concert.wishlist ? [['general', 'Overview'], ['updates', 'Updates']] : !past ? [['general','General'],['timetable','Timetable'],['tickets','Tickets'],['financial','Costs']] : [['general', 'General'], ['financial', 'Financial'], ...(past && (!isFestival || (concert.acts || []).length > 0) ? [['setlist', isFestival ? 'Lineup' : 'Setlist']] : [])]).map(([id, label]) => (
              <button key={id} onClick={() => setDetailTab(id)} style={{ flex: 1, background: detailTab === id ? "#1a1a30" : "none", border: `1px solid ${detailTab === id ? "#a78bfa" : "#1f1f35"}`, borderRadius: 8, padding: "7px 0", fontSize: 12, fontWeight: detailTab === id ? 700 : 400, color: detailTab === id ? "#a78bfa" : "#6b6a8f", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>{label}</button>
            ))}
          </div>}

          {concert.wishlist && <>
            {detailTab === 'general' && concert.photo && <PhotoImg path={concert.photo} pos={concert.photoPos} variant="detail" style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 12, marginBottom: 12 }} />}
            <WishlistUpdateDetails key={concert.id} concert={concert} onSave={async (...args) => { const result = await onSave(...args); if (!result?.error && !args[0].wishlist) setDetailTab('general'); return result }} onGotTickets={option => { setForm(normalizeConcertForm({...concert,wishlist:false,bookedAt:concert.bookedAt||new Date().toISOString(),...(option?{ticketType:option.label,selectedTicketOption:option}: {})})); setEditorTab('show'); setEditing(true); }} />
          </>}
          {!concert.wishlist && past && detailTab === 'general' && (
          <>
          {/* Photo */}
          {concert.photo && (
            <div style={{ marginBottom: 14 }}>
              <PhotoImg path={concert.photo} pos={concert.photoPos} variant="detail" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 12 }} />
            </div>
          )}

          <MoodGlow path={concert.photo || (typeof settings.artistPhotos?.[concert.artist] === 'string' ? settings.artistPhotos[concert.artist] : null)} />
          <TicketStub concert={concert} scope={ticketAccount} ratingMax={settings.ratingSystem || 5} dateText={formatDate(concert.date) + (concert.endDate && concert.endDate !== concert.date ? ' – ' + formatDate(concert.endDate) : '')} place={isOnline(concert) ? 'Online' : [concert.venue, concert.city].filter(Boolean).join(', ')} />
          {!concert.wishlist && past && <ShareCollage concert={concert} ratingMax={settings.ratingSystem || 5} onNotify={onNotify} />}
          {ticketSaleBlock}
          {/* Stat cards */}
          {statCards.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${statCards.length}, 1fr)`, gap: 8, marginBottom: 14 }}>
              {statCards.map(({ label, value, nav }) => (
                <div key={label} {...(nav ? pressable(() => onNavigate({ view: nav, friendNames: nav === 'friends' ? companions : undefined })) : {})} style={{ background: "#13131f", borderRadius: 10, padding: "10px 8px", textAlign: "center", cursor: nav ? "pointer" : "default" }}>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: label === "Rating" ? 13 : 15, fontWeight: 800, color: label === "Rating" && concert.favorite ? "#facc15" : "#a78bfa", lineHeight: 1 }}>{value}{nav ? <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 2 }}>›</span> : null}</div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 4 }}>{label}</div>
                </div>
              ))}
            </div>
          )}
          {/* Cross-link to other years of the same recurring festival */}
          {isFestival && (() => {
            const others = concerts.filter(c => c.id !== concert.id && c.type === 'festival' && c.artist === concert.artist && isPast(c.date)).sort((a, b) => a.date.localeCompare(b.date));
            if (others.length === 0) return null;
            return (
              <div style={{ background: "#12122a", border: "1px solid #2e2e5a", borderRadius: 10, padding: "10px 12px", marginBottom: 12, fontSize: 12, color: "#818cf8" }}>
                You've also been in {others.map((c, i) => (
                  <span key={c.id}>
                    <button onClick={() => onOpenOther(c)} style={{ background: 'none', border: 'none', padding: 0, color: "#a78bfa", fontWeight: 700, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 2, fontSize: 12, fontFamily: "inherit" }}>{c.date.slice(0, 4)}</button>
                    {i < others.length - 2 ? ", " : i === others.length - 2 ? " and " : ""}
                  </span>
                ))}
              </div>
            );
          })()}
          {/* Tag pills — favorite & moments first, category tags below */}
          {(concert.favorite || (concert.tags || []).length > 0) && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
              {concert.favorite && <Badge color="#2a2410" textColor="#facc15">★ all-time fave</Badge>}
              {(concert.tags || []).map(t => <Badge key={t} color="#1a1030">{t}</Badge>)}
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
            {isFestival && <Badge color="#1a1030">🎪 Festival</Badge>}
            {concert.wishlist ? <Badge color="#0a1a12">want to go</Badge> : !past && <Badge color="#0d1a15">upcoming</Badge>}
            {concert.seenAs && <Badge color="#1a1a30">{concert.seenAs}</Badge>}
            {(concert.ticketAddons || []).map(a => <Badge key={a} color="#1a1030">{a}</Badge>)}
            {concert.venueSize && <Badge color="#13131f">{concert.venueSize}</Badge>}
            {getGenres(concert).map(g => <Badge key={g} color="#13131f">{g}</Badge>)}
            {concert.subgenre && <Badge color="#13131f">{concert.subgenre}</Badge>}
          </div>
          {past && !concert.wishlist && detailTab === 'general' && <ShowMemberLineups concert={concert} settings={settings} />}
          </>
          )}
        </div>

        <div style={{ borderTop: "1px solid #1a1a2e" }} />

        <div style={{ padding: "16px 20px 100px", display: "flex", flexDirection: "column", gap: 18 }}>
          {!concert.wishlist && !past && detailTab === 'general' && (
            <>
              <UpcomingEvening concert={concert} online={online} onEdit={editTimetable} />
              <ScheduleReviewLink concert={concert} settings={settings} onOpen={() => setDetailTab('timetable')} />
              <UpcomingShowOverview concert={concert} settings={settings} />
            </>
          )}
          {!concert.wishlist && !past && detailTab === 'timetable' && (
            <>
              <ShowMemberLineups concert={concert} settings={settings} />
              <ShowSchedule key={concert.id} settings={settings} concert={concert} onSave={onSave} onEdit={editTimetable} />
              <CalendarExport concert={concert} compact />
            </>
          )}
          {!concert.wishlist && !past && detailTab === 'tickets' && (
            <div style={detailCard}>
              <TicketFiles account={ticketAccount} concert={concert} view={ticketView} onChangeView={setTicketView} onEdit={editTickets}
                ticketDate={concert.date && concert.date !== '9999-12-31' ? formatDate(concert.date) : ''}
                ticketLabel={(concert.tickets || []).map(t => t.name).filter(Boolean).join(' · ') || concert.ticketType}
                price={ticketTotal(concert) > 0 ? '€' + ticketTotal(concert).toFixed(2) : ''}
                shopUrl={safeExternalUrl(concert.ticketSaleLink)} accessUrl={safeExternalUrl(concert.ticketAccessUrl)} />
            </div>
          )}
          {past && detailTab==='general' && canLogPostShow(concert) && <button type="button" onClick={() => setPostShowOpen(true)} style={{...detailCard,minHeight:44,textAlign:'left',color:'#a78bfa',cursor:'pointer'}}>Log this show ›</button>}
          {!concert.wishlist && past && detailTab==='general' && <CalendarExport concert={concert} />}
          {/* Costs */}
          {detailTab === 'financial' && ((concert.tickets || []).length > 0 || concert.ticketPrice || merchTotal > 0) && (
            <div>
              {(() => {
                const ticketItems = (concert.tickets && concert.tickets.length > 0)
                  ? concert.tickets.filter(t => t.price).map(t => [t.name || "Ticket", parseFloat(t.price) || 0])
                  : concert.ticketPrice ? [[concert.ticketType ? `Ticket (${concert.ticketType})` : "Ticket", concert.ticketPrice]] : [];
                const merchItems = (concert.merch || []).filter(m => m.price).map(m => [m.item || "Item", parseFloat(m.price) || 0]);
                const otherCostItems = (concert.otherCosts || []).filter(c => c.price).map(c => [c.name || "Other", parseFloat(c.price) || 0]);
                const travelItems = concert.travelCost ? [["Travel", parseFloat(concert.travelCost) || 0]] : [];
                const addons = concert.ticketAddons || [];
                const Group = (heading, items, bold = false, extras = []) => {
                  if (items.length === 0 && extras.length === 0) return null;
                  if (items.length <= 1 && extras.length === 0) return (
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid #1a1a2e" }}>
                      <span style={{ color: bold ? "#c4c2f0" : "#6b6a8f", fontSize: 12, fontWeight: bold ? 700 : 400 }}>{items[0]?.[0] || heading}</span>
                      {items[0] && <span style={{ color: "#c4c2f0", fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: bold ? 700 : 400 }}>€{items[0][1].toFixed(2)}</span>}
                    </div>
                  );
                  const subtotal = items.reduce((s, [, v]) => s + v, 0);
                  return (
                    <div style={{ padding: "5px 0", borderBottom: "1px solid #1a1a2e" }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#c4c2f0", fontSize: 12, fontWeight: bold ? 700 : 600 }}>{heading}</span>
                        {items.length > 0 && <span style={{ color: "#c4c2f0", fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: bold ? 700 : 400 }}>€{subtotal.toFixed(2)}</span>}
                      </div>
                      {items.map(([label, amount], i) => (
                        <div key={i} style={{ display: "flex", justifyContent: "space-between", paddingLeft: 14, marginTop: 4 }}>
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>· {label}</span>
                          <span style={{ color: "#8b89ab", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>€{amount.toFixed(2)}</span>
                        </div>
                      ))}
                      {extras.map((label, i) => (
                        <div key={`x${i}`} style={{ paddingLeft: 14, marginTop: 4 }}>
                          <span style={{ color: "#f472b6", fontSize: 11 }}>· includes {label}</span>
                        </div>
                      ))}
                    </div>
                  );
                };
                return (
                  <>
                    {Group("Tickets", ticketItems, true, addons)}
                    {Group("Merch", merchItems)}
                    {Group("Other", otherCostItems)}
                    {Group("Travel", travelItems)}
                  </>
                );
              })()}
              {totalCost > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 7 }}>
                  <span style={{ color: "#a78bfa", fontSize: 12, fontWeight: 700 }}>Total</span>
                  <span style={{ color: "#a78bfa", fontSize: 12, fontWeight: 700, fontFamily: "'DM Mono', monospace" }}>€{totalCost.toFixed(2)}</span>
                </div>
              )}
              {totalCost > 0 && getSongList(concert.setlist).length > 0 && (
                <div style={{ textAlign: "right", fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 1 }}>
                  €{(totalCost / getSongList(concert.setlist).length).toFixed(2)} / song ({getSongList(concert.setlist).length} songs)
                </div>
              )}
              {totalCost > 0 && concert.rating > 0 && (
                <div style={{ textAlign: "center", fontStyle: "italic", color: "#8b89ab", fontSize: 12, marginTop: 12, paddingTop: 12, borderTop: "1px solid #1a1a2e" }}>
                  "€{totalCost.toFixed(0)} for a {"★".repeat(concert.rating)} night"
                </div>
              )}
            </div>
          )}
          {detailTab === 'financial' && !((concert.tickets || []).length > 0 || concert.ticketPrice || merchTotal > 0) && (
            <div style={{ textAlign: "center", color: "#2e2e4a", fontSize: 12, fontFamily: "'DM Mono', monospace", padding: "24px 0" }}>no costs logged</div>
          )}

          {/* Notes */}
          {!concert.wishlist && past && detailTab === 'general' && concert.notes && (
            <div style={detailCard}>
              {sec("Notes")}
              <div style={{ color: "#c4c2f0", fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{concert.notes}</div>
            </div>
          )}

          {!concert.wishlist && past && detailTab === 'general' && !concert.notes && (
            <div style={{ textAlign: "center", color: "#2e2e4a", fontSize: 12, fontFamily: "'DM Mono', monospace", padding: "24px 0" }}>no notes added</div>
          )}

          {past && detailTab === 'general' && <ReferenceComparison key={concert.id} concert={concert} onSave={onSave} />}

          {/* Acts — festivals */}
          {detailTab === 'setlist' && isFestival && (concert.acts || []).length > 0 && (
            <div style={detailCard}>
              {sec("Acts seen")}
              {(() => {
                const acts = concert.acts || [];
                const hearted = acts.filter(a => a.highlight).length;
                const ratedActs = acts.filter(a => a.rating);
                const avgActRating = ratedActs.length ? (ratedActs.reduce((s, a) => s + a.rating, 0) / ratedActs.length).toFixed(1) : null;
                const numDays = festivalDays(concert.date, concert.endDate);
                const dayRatings = numDays > 1 ? Array.from({ length: numDays }, (_, i) => {
                  const dayActs = acts.filter(a => a.day === i + 1 && a.rating);
                  return dayActs.length ? dayActs.reduce((s, a) => s + a.rating, 0) / dayActs.length : 0;
                }) : [];
                const maxDayRating = Math.max(...dayRatings, 1);
                return (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${avgActRating ? 3 : 2}, 1fr)`, gap: 6, marginBottom: 14 }}>
                      <div style={{ background: "#0c0c14", borderRadius: 8, padding: "8px 4px", textAlign: "center" }}><div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#a78bfa" }}>{acts.length}</div><div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>acts seen</div></div>
                      {hearted > 0 && <div style={{ background: "#0c0c14", borderRadius: 8, padding: "8px 4px", textAlign: "center" }}><div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#f472b6" }}>{hearted}</div><div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>hearted</div></div>}
                      {avgActRating && <div style={{ background: "#0c0c14", borderRadius: 8, padding: "8px 4px", textAlign: "center" }}><div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#a78bfa" }}>★{avgActRating}</div><div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>avg rating</div></div>}
                    </div>
                    {numDays > 1 && dayRatings.some(r => r > 0) && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Rating by day</div>
                        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 44 }}>
                          {dayRatings.map((r, i) => (
                            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
                              <div style={{ width: "100%", maxWidth: 34, background: r > 0 ? "#a78bfa" : "#1f1f35", borderRadius: "4px 4px 0 0", height: `${Math.max(3, (r / maxDayRating) * 34)}px` }} />
                              <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>Day {i + 1}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
              <FestivalActsSection
                acts={concert.acts || []}
                onChange={() => {}}
                startDate={concert.date}
                endDate={concert.endDate}
                readOnly
                ratingMax={settings.ratingSystem || 5}
                onArtistClick={name => onNavigate({ view: 'artists', artist: name })}
              />
            </div>
          )}

          {/* Setlist — headliner + support + guests, always visible on the dedicated page */}
          {detailTab === 'setlist' && past && !isFestival && (() => {
            const roleConfig = {
              headliner: { color: '#a78bfa', bg: '#1a1a30' },
              support:   { color: '#818cf8', bg: '#131328' },
            };
            const guestNames = featuredGuests(concert);
            const openSetlistArtist = guest => onNavigate({ view: 'artists', artist: guestNames.find(name => name.toLowerCase() === guest.toLowerCase()) || guest });
            const performers = setlistPerformers;
            const playlistPerformers = filterSetlistPerformers(performers, exportFilter);
            const allSongsFlat = performers.flatMap(p => p.songs);
            // Excludes intro-like entries (e.g. SKZ Anthem) from the counted stats —
            // iconic, but not really "a song" in the sense of songs played/length.
            const isIntroSong = s => typeof s === 'object' && s?.sectionLabel === 'INTRO';
            const countableSongsFlat = getSongList(allSongsFlat).filter(s => !isIntroSong(s));
            const hasNotes = allSongsFlat.some(s => typeof s === 'object' && s?.info);
            const hasCovers = allSongsFlat.some(s => typeof s === 'object' && s?.cover);
            const hasAlbums = allSongsFlat.some(s => typeof s === 'object' && s?.albumName);
            const presentCategories = new Set(allSongsFlat.map(s => sectionLabelCategory(getSongSectionLabel(s), getSongSectionCategory(s))).filter(Boolean));
            const filterRows = [
              ...(hasNotes ? [['notes', 'Notes']] : []),
              ...(presentCategories.has('ments') ? [['ments', 'Ments']] : []),
              ...(presentCategories.has('encore') ? [['encore', 'Encore']] : []),
              // Surprise/secret songs aren't offered as a togglable filter — they're
              // the moments people most want to see, not something to hide.
              ...(presentCategories.has('headers') ? [['headers', 'Other headers (era, act, etc.)']] : []),
              ...(hasAlbums ? [['albums', 'Album groupings']] : []),
              ...(hasCovers ? [['covers', 'Covers']] : []),
            ];
            return (
              <div style={detailCard}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, position: 'relative' }}>
                  {sec("Setlist")}
                  <div style={{ display: "flex", gap: 10, alignItems: 'center', marginBottom: 8 }}>
                    {hasAlbums && (
                      <button
                        onClick={() => setSetlistSort(s => s === 'night' ? 'album' : 'night')}
                        aria-label={setlistSort === 'night' ? 'Sort by album' : 'Sort by order of the night'}
                        title={setlistSort === 'night' ? 'Order of the night — tap to sort by album' : 'By album — tap to sort by order of the night'}
                        style={{ background: 'none', border: 'none', padding: 4, color: setlistSort === 'album' ? '#a78bfa' : '#6b6a8f', cursor: 'pointer', lineHeight: 1, display: 'flex' }}
                      >
                        {setlistSort === 'night'
                          ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>
                          : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>}
                      </button>
                    )}
                    {filterRows.length > 0 && (
                      <button
                        onClick={() => setSetlistViewOpen(o => !o)}
                        aria-label="View options" title="View options"
                        style={{ background: 'none', border: 'none', padding: 4, color: Object.values(setlistView).some(v => !v) ? '#a78bfa' : '#6b6a8f', cursor: 'pointer', lineHeight: 1, display: 'flex', position: 'relative' }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                        {Object.values(setlistView).some(v => !v) && <span style={{ position: 'absolute', top: 2, right: 2, width: 6, height: 6, borderRadius: '50%', background: '#a78bfa' }} />}
                      </button>
                    )}
                    {settings.spotifyAccessToken && playlistPerformers.some(p => getSongList(p.songs).some(s => s?.spotifyId)) && (
                      <button
                        disabled={exportingPlaylist}
                        onClick={() => {
                          const songs = playlistPerformers.flatMap(p => getSongList(receiptSetlistRows(p.songs, setlistSort === 'album' ? 'album' : 'performed')));
                          handleExportPlaylist(songs, playlistPerformers.length === 1 ? playlistPerformers[0].name : concert.artist);
                        }}
                        aria-label="Save to Spotify" title={exportingPlaylist ? 'Saving…' : 'Save to Spotify'}
                        style={{ background: 'none', border: 'none', padding: 4, color: '#1DB954', cursor: exportingPlaylist ? 'default' : 'pointer', lineHeight: 1, display: 'flex', opacity: exportingPlaylist ? 0.5 : 1 }}
                      >
                        <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.48.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141 4.32-1.319 9.719-.66 13.439 1.621.361.181.54.78.301 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
                      </button>
                    )}
                  </div>
                  {setlistViewOpen && (
                    <>
                      <div onClick={() => setSetlistViewOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 30 }} />
                      <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, background: '#13131f', border: '1px solid #2e2e50', borderRadius: 10, padding: 8, zIndex: 31, minWidth: 220, boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>
                        {filterRows.map(([key, label]) => (
                          <button key={key} onClick={() => toggleSetlistView(key)} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', padding: '7px 8px', cursor: 'pointer', textAlign: 'left', borderRadius: 6 }}>
                            <div style={{ width: 14, height: 14, borderRadius: 4, border: `1px solid ${setlistView[key] ? '#a78bfa' : '#3a3a5a'}`, background: setlistView[key] ? '#a78bfa' : 'none', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {setlistView[key] && <span style={{ color: '#0c0c14', fontSize: 10, lineHeight: 1 }}>✓</span>}
                            </div>
                            <span style={{ color: '#c4c2f0', fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>{label}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                {(() => {
                  const formatMs = ms => { const m = Math.round(ms / 60000); const h = Math.floor(m / 60); return h > 0 ? `${h}h ${m % 60}m` : `${m}m`; };
                  // A partial sum is only useful as a lower bound if most of the show
                  // is actually accounted for — 2 of 30 songs Spotify-matched gives a
                  // number ("8m+") so far off it's more misleading than no number at
                  // all, even with the "+". Below ~60% coverage, just omit it.
                  const msFor = list => {
                    const withDuration = list.filter(song => typeof song === 'object' && song?.durationMs);
                    const ms = withDuration.reduce((s, song) => s + song.durationMs, 0);
                    const coverage = list.length > 0 ? withDuration.length / list.length : 0;
                    return { ms, complete: coverage === 1, usable: coverage >= 0.6 };
                  };
                  const totalMs = msFor(countableSongsFlat);
                  const tiles = performers.length > 1
                    ? [
                        { label: 'Songs', value: countableSongsFlat.length },
                        ...performers
                          .map(p => ({ label: p.name, ...msFor(p.songs.filter(s => !isIntroSong(s))) }))
                          .filter(p => p.ms > 0 && p.usable)
                          .map(p => ({ label: p.label, value: formatMs(p.ms) + (p.complete ? '' : '+') })),
                      ]
                    : [
                        { label: 'Songs', value: countableSongsFlat.length },
                        ...(totalMs.ms > 0 && totalMs.usable ? [{ label: 'Length', value: formatMs(totalMs.ms) + (totalMs.complete ? '' : '+') }] : []),
                      ];
                  return tiles.length > 1 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tiles.length}, 1fr)`, gap: 8, marginBottom: 14 }}>
                      {tiles.map(t => (
                        <div key={t.label} style={{ background: '#0c0c14', borderRadius: 10, padding: '9px 4px', textAlign: 'center' }}>
                          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>{t.value}</div>
                          <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.label}</div>
                        </div>
                      ))}
                    </div>
                  ) : null;
                })()}
                {performers.length === 1 && performers[0].role === 'headliner' ? (
                  <>
                    {performers[0].songs.length > 0
                      ? <SetlistSection concert={concert} settings={settings} overrideSongs={performers[0].songs} onArtistClick={openSetlistArtist} readOnly setlistView={setlistView} sortMode={setlistSort} />
                      : <div style={{ fontSize: 12, color: '#2e2e4a', fontFamily: "'DM Mono', monospace", padding: '8px 0' }}>no setlist logged</div>}
                  </>
                ) : performers.map(({ key, name, role, songs }) => {
                  const { color, bg } = roleConfig[role] || roleConfig.support;
                  return (
                    <div key={key} style={{ marginBottom: 6 }}>
                      <div style={{
                        width: '100%', textAlign: 'left', background: '#13131f',
                        border: '1px solid #1f1f35', borderLeft: `3px solid ${color}`,
                        borderRadius: 10, padding: '10px 14px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 9, color, fontFamily: "'DM Mono', monospace", padding: '1px 5px', background: bg, borderRadius: 99, textTransform: 'uppercase', letterSpacing: '0.05em', flexShrink: 0 }}>{role}</span>
                          <span {...pressable(e => { e.stopPropagation(); onNavigate({ view: 'artists', artist: name }); })} style={{ color: '#c4c2f0', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>{name}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          {songs.length > 0
                            ? <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace" }}>♫ {getSongList(songs).length}</span>
                            : <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace" }}>+ setlist</span>}
                        </div>
                      </div>
                      {(
                        <div style={{ marginTop: 6, paddingLeft: 12, borderLeft: `2px solid ${color}44` }}>
                          {songs.length > 0
                            ? <SetlistSection
                                concert={concert} settings={settings}
                                overrideSongs={songs}
                                onArtistClick={openSetlistArtist}
                                overrideArtist={key === '__headliner__' ? undefined : name}
                                readOnly
                                setlistView={setlistView}
                                sortMode={setlistSort}
                              />
                            : <div style={{ fontSize: 11, color: '#2e2e4a', fontFamily: "'DM Mono', monospace", padding: '8px 0' }}>no setlist logged</div>
                          }
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

        </div>

        {postShowOpen && canLogPostShow(concert) && <PostShowLog concert={concert} concerts={concerts} ratingMax={settings.ratingSystem||5} onSave={onSave} onClose={() => setPostShowOpen(false)} />}

        {/* Share / Receipt */}
        {showReceipt && (() => {
          const ticketItems = (concert.tickets && concert.tickets.length > 0)
            ? concert.tickets.filter(t => t.price).map(t => [t.name || "Ticket", parseFloat(t.price) || 0])
            : concert.ticketPrice ? [[concert.ticketType ? `Ticket (${concert.ticketType})` : "Ticket", parseFloat(concert.ticketPrice) || 0]] : [];
          const merchItems = (concert.merch || []).filter(m => m.price).map(m => [m.item || "Item", parseFloat(m.price) || 0]);
          const otherCostItems = (concert.otherCosts || []).filter(c => c.price).map(c => [c.name || "Other", parseFloat(c.price) || 0]);
          const travelItems = (concert.travelCost ? [["Travel", parseFloat(concert.travelCost) || 0]] : []);
          const moneyLines = [...(receiptCosts.includes('tickets') ? ticketItems : []), ...(receiptCosts.includes('merch') ? merchItems : []), ...(receiptCosts.includes('other') ? otherCostItems : []), ...(receiptCosts.includes('travel') ? travelItems : [])];
          const total = moneyLines.reduce((s, [, v]) => s + v, 0);
          const songs = receiptGroups.flatMap(p => p.songs).filter(song => !isSectionRow(song));
          const genres = getGenres(concert);
          const lineup = concert.type === 'festival' ? (concert.acts || []).map(a => a.name).filter(Boolean) : [];
          const tabs = [['general', 'General'], ['financial', 'Financial'], ...(songs.length > 0 ? [['setlist', 'Setlist']] : []), ['notes', 'Notes']];
          const Section = ({ children }) => <div style={{ borderTop: "1px dashed var(--receipt-line)", paddingTop: 8, marginTop: 8 }}>{children}</div>;
          const costRows = moneyLines.map(([label,amount],i)=><div key={i} style={{display:'flex',justifyContent:'space-between',gap:12,marginBottom:3}}><span style={{minWidth:0,flex:1}}>{label}</span><span style={{whiteSpace:'nowrap'}}>€{amount.toFixed(2)}</span></div>);
          const generalContent = (
            <Section>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}><span>Location</span><span>{isOnline(concert) ? formatOnlineLocation(concert) : `${concert.city}${concert.country ? `, ${concert.country}` : ''}`}</span></div>
              {genres.length > 0 && <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}><span>Genre</span><span>{genres.join(', ')}</span></div>}
              {(concert.friends || []).length > 0 && <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}><span>With</span><span>{concert.friends.join(", ")}</span></div>}
              {concert.rating > 0 && <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}><span>Rating</span><span>{"★".repeat(concert.rating)}</span></div>}
              {receiptSections.includes('financial') && receiptCosts.length===1 && costRows}
              {lineup.length > 0 && <div style={{ marginTop: 6 }}><div style={{ marginBottom: 2 }}>Lineup:</div><div style={{ color: "var(--receipt-muted)" }}>{lineup.join(', ')}</div></div>}
              {memberLineupLines(concert).map((line, index) => <div key={'members-' + index} style={{ marginTop: 4, overflowWrap: 'anywhere' }}>{line}</div>)}
              {concert.favorite && <div style={{ textAlign: "center", marginTop: 6, fontWeight: 700 }}>★ ALL-TIME FAVE ★</div>}
            </Section>
          );
          const financialContent = receiptCosts.length > 1 ? (
            <Section>
              {moneyLines.length > 0 ? <>{costRows}<div style={{borderTop:'1px dashed var(--receipt-line)',marginTop:6,paddingTop:6,display:'flex',justifyContent:'space-between',fontWeight:700}}><span>TOTAL</span><span>€{total.toFixed(2)}</span></div></> : <div>No costs logged</div>}
            </Section>
          ) : <div style={{marginTop:3}}>{costRows}</div>;
          const timedSongs = songs.filter(song => typeof song === 'object' && song?.durationMs);
          // Same rule as the Setlist tab: a sum over a few Spotify-matched songs is misleading, so only show it at 60% coverage or more.
          const setlistTotalMs = songs.length > 0 && timedSongs.length / songs.length >= 0.6 ? timedSongs.reduce((s, song) => s + song.durationMs, 0) : 0;
          const formatSetlistLength = ms => { const mins = Math.round(ms / 60000); const h = Math.floor(mins / 60), m = mins % 60; return h > 0 ? `~${h}h ${m}m` : `~${m}m`; };
          const setlistContent = (
            <Section>
              {setlistTotalMs > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--receipt-muted)", marginBottom: 8, paddingBottom: 6, borderBottom: "1px dashed var(--receipt-line)" }}>
                  <span>{songs.length} songs</span><span>{formatSetlistLength(setlistTotalMs)}</span>
                </div>
              )}
              {receiptGroups.map(({ key, name, songs: rows }) => {
                let position = 0;
                return <div key={key} style={{ marginTop: 8 }}>
                  {showReceiptPerformers && <div style={{ fontWeight: 700, marginBottom: 6 }}>{name}</div>}
                  {rows.map((s, i) => {
                    if (isSectionEnd(s)) return <div key={i} style={{ height: 12 }} />;
                    if (isSectionRow(s)) return (
                      <div key={i} style={{ color: 'var(--receipt-accent)', margin: '8px 0 6px', fontSize: 10 }}>
                        {s.sectionCategory === 'location' ? <div>{s.label}</div> : <div style={{ textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.08em' }}>— {s.label} —</div>}
                        {s.sectionNote && <div style={{ paddingLeft: 32, color: 'var(--receipt-muted)', fontStyle: 'italic' }}>{s.sectionNote}</div>}
                      </div>
                    );
                    const info = getSongInfo(s), cover = getSongCover(s), guests = songGuestNames(s);
                    const number = ++position;
                    return (
                    <div key={i} style={{ marginBottom: 6, lineHeight: 1.5, textAlign: "left" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <span style={{ color: "var(--receipt-muted)", width: 24, flexShrink: 0, textAlign: "right" }}>{number}.</span>
                        <span style={{minWidth:0,flex:1,overflowWrap:"anywhere",textAlign:"left"}}>{s?.type === 'medley' ? 'Mashup of' : getSongName(s)}{cover && <span style={{ color: "var(--receipt-accent)" }}> ↩ {typeof cover === 'string' ? cover : 'cover'}</span>}</span>
                      </div>
                      {s?.type === 'medley' && (s.parts || []).map((part,pi)=><div key={pi} style={{marginLeft:32,minWidth:0,fontSize:11,lineHeight:1.5,overflowWrap:'anywhere',textAlign:'left'}}>{getSongName(part)}{getSongInfo(part) && <span style={{color:'#777',fontStyle:'italic'}}> — {getSongInfo(part)}</span>}</div>)}
                      {guests.length > 0 && <div style={{ paddingLeft: 32, color: 'var(--receipt-accent)', fontSize: 11 }}>with {guests.join(', ')}</div>}
                      {info && <div style={{ paddingLeft: 32, color: "var(--receipt-muted)", fontSize: 11, fontStyle: "italic" }}>"{info}"</div>}
                    </div>
                    );
                  })}
                </div>;
              })}
            </Section>
          );
          return (
            <ModalOverlay label="Show receipt" style={{ position: "fixed", inset: 0, background: "rgba(6,6,12,0.9)", zIndex: 400, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onDismiss={() => setShowReceipt(false)}>
              <div onClick={e => e.stopPropagation()} style={{ maxWidth: 360, width: "100%", maxHeight: "calc(100dvh - 48px)", overflowY: "auto" }}>
                <label style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,padding:'4px 0 12px',color:'#c4c2f0',fontSize:13}}>Image colours<select aria-label="Image colours" value={receiptColour} onChange={e=>setReceiptColour(e.target.value)} style={{background:'#13131f',color:'#a78bfa',border:'1px solid #2e2e50',borderRadius:8,padding:8,fontSize:16}}><option value="light">Light</option><option value="dark">Dark</option><option value="purple">Purple</option><option value="blue">Blue</option></select></label>
                <details style={{background:'#13131f',border:'1px solid #2e2e50',borderRadius:12,marginBottom:12,color:'#c4c2f0'}}>
                  <summary style={{padding:'12px 14px',minHeight:44,cursor:'pointer',fontFamily:"'DM Sans', sans-serif",fontSize:13}}>Customize export · {receiptSections.length} sections</summary>
                  <div style={{padding:'0 14px 10px',maxHeight:'35dvh',overflowY:'auto'}}>
                    {tabs.map(([id,label])=><div key={id}>
                      <label style={{display:'flex',justifyContent:'space-between',alignItems:'center',minHeight:46,borderTop:'1px solid #25243a',fontSize:13}}>{label}<input type="checkbox" checked={receiptSections.includes(id)} onChange={e=>setReceiptSections(old=>e.target.checked?[...old,id]:old.length>1?old.filter(x=>x!==id):old)} style={{accentColor:'#a78bfa',width:18,height:18}} /></label>
                      {id==='setlist' && receiptSections.includes(id) && setlistScopes.length > 1 && <SetlistScopeSelect options={setlistScopes} value={activeReceiptFilter} onChange={setReceiptFilter} style={{ width: '100%', margin: '4px 0' }} />}
                      {id==='setlist' && receiptSections.includes(id) && <label style={{display:'flex',justifyContent:'space-between',alignItems:'center',minHeight:44,paddingLeft:12,fontSize:12,color:'#9491b8'}}>Order<select value={receiptSort} onChange={e=>setReceiptSort(e.target.value)} style={{background:'#13131f',color:'#a78bfa',border:0,maxWidth:'65%',padding:'8px 0',fontSize:16}}><option value="performed">Performed order</option><option value="album">By album</option><option value="alpha">A–Z</option></select></label>}
                      {id==='financial' && receiptSections.includes(id) && [['tickets','Ticket price'],['merch','Merch'],['travel','Travel'],['other','Other costs']].map(([key,text])=><label key={key} style={{display:'flex',justifyContent:'space-between',alignItems:'center',minHeight:44,paddingLeft:12,fontSize:12,color:'#9491b8'}}>{text}<input type="checkbox" checked={receiptCosts.includes(key)} onChange={e=>setReceiptCosts(old=>e.target.checked?[...old,key]:old.filter(x=>x!==key))} style={{accentColor:'#a78bfa',width:18,height:18}} /></label>)}
                    </div>)}
                  </div>
                </details>
                <div style={{maxHeight:'50dvh',overflowY:'auto'}}>
                <div ref={receiptRef} data-show-receipt style={{
                  '--receipt-muted':receiptPalette.muted,'--receipt-line':receiptPalette.line,'--receipt-accent':receiptPalette.accent,
                  background: receiptPalette.bg, color: receiptPalette.text, padding: "20px 18px 32px", fontFamily: "'DM Mono', monospace", fontSize: 12,
                  width: "100%", overflowWrap: "anywhere",
                  clipPath: "polygon(0 0,100% 0,100% calc(100% - 8px),95% 100%,90% calc(100% - 8px),85% 100%,80% calc(100% - 8px),75% 100%,70% calc(100% - 8px),65% 100%,60% calc(100% - 8px),55% 100%,50% calc(100% - 8px),45% 100%,40% calc(100% - 8px),35% 100%,30% calc(100% - 8px),25% 100%,20% calc(100% - 8px),15% 100%,10% calc(100% - 8px),5% 100%,0 calc(100% - 8px))"
                }}>
                  <div style={{ textAlign: "center", fontWeight: 700, marginBottom: 4 }}>★ {concert.artist?.toUpperCase()} ★</div>
                  <div style={{ textAlign: "center", fontSize: 10, color: receiptPalette.muted }}>{formatDate(concert.date)}{concert.venue ? ` — ${concert.venue.toUpperCase()}` : ""}</div>

                  {receiptSections.includes('general') && generalContent}
                  {receiptSections.includes('financial') && !(receiptSections.includes('general') && receiptCosts.length===1) && financialContent}
                  {receiptSections.includes('setlist') && setlistContent}
                  {receiptSections.includes('notes') && <Section>{concert.criedSong && <div>Cried: {concert.criedSong}</div>}{concert.notes && <div style={{whiteSpace:'pre-wrap'}}>{concert.notes}</div>}{!concert.notes && !concert.criedSong && <div>No notes logged</div>}</Section>}

                  <div style={{ textAlign: "center", fontSize: 9, color: receiptPalette.muted, marginTop: 12 }}>· · · THANK YOU · · ·</div>
                </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button onClick={() => handleShare()} style={{ flex: 1, background: "none", border: "1px solid rgba(244,241,232,0.3)", color: "#f4f1e8", borderRadius: 8, padding: "8px 0", fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>Copy as text</button>
                  <button onClick={handleCopyImage} style={{ flex: 1, background: "rgba(244,241,232,0.15)", border: "1px solid rgba(244,241,232,0.3)", color: "#f4f1e8", borderRadius: 8, padding: "8px 0", fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>Copy as image</button>
                </div>
              </div>
            </ModalOverlay>
          );
        })()}
      </div>
    );
  }

  return (
    <div style={{
      position: "fixed", inset: 0, background: "#0c0c14",
      overflowY: "auto", zIndex: 100
    }}>
      {/* Edit mode header */}
      <div className="glass-header" style={{
        position: "sticky", top: 0,
        borderBottom: "1px solid #1e3028", padding: "16px 20px",
        display: "flex", alignItems: "center", gap: 12, zIndex: 10
      }}>
        <button onClick={cancelEditing} style={{
          background: "none", border: "none", color: "#a78bfa",
          fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1
        }}>←</button>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "#e2e0ff" }}>{concert.artist}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{formatDate(concert.date)} · {concert.city}</div>
        </div>
        <button onClick={async () => {
          if (photoBusy) return;
          const result = await onSave(form, {notify:true});
          if (result?.error) return;
          // * Only now is the show definitely no longer referencing these files.
          // * A failure here leaves an unreferenced file behind, which is untidy but
          // * harmless — never worth blocking the save or alarming the user over.
          const toDelete = [...new Set(pendingPhotoDeletes.current)].filter(path => path !== form.photo);
          pendingPhotoDeletes.current = [];
          if (toDelete.length) {
            Promise.resolve(result?.synced ?? true).then(synced => {
              if (synced) toDelete.forEach(path => deleteConcertPhoto(path).catch(() => { /* orphaned file */ }));
            });
          }
          setEditing(false);
        }} disabled={photoBusy} style={{ background: "#a78bfa", border: "1px solid #a78bfa", color: "#0c0c14", borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>{photoBusy ? "Uploading…" : "Save"}</button>
      </div>

      <ConcertEditorTabs value={editorTab} onChange={setEditorTab} festival={form.type === 'festival'} upcoming={!past} />
      <div style={{ padding: "20px" }}>

        {editorTab === 'timetable' && !past && !form.wishlist && (
          <div style={{ ...detailCard, padding: 16, marginBottom: 12 }}>
            <EveningPlanFields concert={form} inputStyle={inputStyle} onChange={rows => update('eveningPlans', rows)} />
          </div>
        )}
        {editorTab === 'timetable' && !form.wishlist && form.date && form.date !== '9999-12-31' && (form.endDate || form.date) >= localDay() && (
          <div style={{ ...detailCard, padding: 16, marginBottom: 12 }}>
            {sec('Show times')}
            <label style={{display:'flex',alignItems:'center',justifyContent:'space-between',minHeight:44,fontSize:13,color:'#c4c2f0'}}>
              Show VIP time
              <input type="checkbox" checked={form.showVipTime ?? settings.showVipTime ?? true} onChange={e => update('showVipTime', e.target.checked)} style={{accentColor:'#a78bfa'}} />
            </label>
            {timetableRows(form,settings,false).map(({key,label,time,supportIndex}) => (
              <label key={key} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,minHeight:48,color:'#9491b8',fontSize:13}}>
                <span style={{overflowWrap:'anywhere'}}>{label}{supportIndex!=null && <small style={{display:'block'}}>Support act</small>}</span>
                <input type="time" aria-label={label + ' time'} value={time || ''} style={{ ...inputStyle, width:140, flexShrink:0, fontSize:16 }} onChange={e => {
                  const value = e.target.value;
                  setForm(current => {
                    if (supportIndex == null) return {...current,[key]:value,scheduleSources:{...current.scheduleSources,[key]:{manual:true}}};
                    return {...current,support:current.support.map((entry,index) => index===supportIndex
                      ? {...(typeof entry === 'string' ? {name:entry,role:'support'} : entry),time:value,timeManuallySet:true} : entry)};
                  });
                }} />
              </label>
            ))}
            <details style={{borderTop:'1px solid #25243a',marginTop:8}}>
              <summary style={{color:'#a78bfa',cursor:'pointer',fontSize:12,padding:'12px 0'}}>+ Add support act</summary>
              <div style={{display:'flex',gap:8}}>
                <input aria-label="Support act name" value={supportInput} onChange={e => setSupportInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addSupport('support'); }} placeholder="Artist name" style={{...inputStyle,minWidth:0,fontSize:16}} />
                <button type="button" disabled={!supportInput.trim()} onClick={() => addSupport('support')} style={{...inputStyle,width:'auto',minHeight:44,color:'#a78bfa'}}>Add</button>
              </div>
            </details>
            <div style={{fontSize:11,color:'#9491b8',marginTop:12}}>Use venue-local times. Leave unknown times empty.</div>
            <label style={{display:'block',fontSize:12,color:'#9491b8',marginTop:12}}>
              Event-page link
              <input type="url" value={form.scheduleUrl || ''} onChange={e => update('scheduleUrl', e.target.value)} placeholder="https://venue.com/this-event" style={{...inputStyle,marginTop:6}} />
            </label>
          </div>
        )}

        {/* Cards */}
        {[

          /* ── PHOTO ── */
          ...(photosEnabled ? [{ title: 'Photo', content: <>
            {form.photo ? <>
              <PhotoAdjust path={form.photo} pos={form.photoPos} onChange={v => update('photoPos', v)} />
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 6 }}>Drag the image to choose which part shows in the rectangle. Applies to the show page and list banner.</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button onClick={() => photoInputRef.current?.click()} disabled={photoBusy} style={{ flex: 1, background: 'none', border: '1px solid #2e2e50', borderRadius: 8, color: '#a78bfa', fontSize: 12, padding: '8px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>{photoBusy ? 'Uploading…' : '📷 Replace photo'}</button>
                <button onClick={() => {
                  if (!window.confirm('Remove this photo? The file is deleted when you save.')) return;
                  setForm(f => {
                    if (f.photo) pendingPhotoDeletes.current.push(f.photo);
                    return { ...f, photo: null, photoPos: null, photoTags: [] };
                  });
                }} disabled={photoBusy} style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 8, color: '#f87171', fontSize: 12, padding: '8px 14px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>✕ Remove</button>
              </div>
              {/* Who's actually in the picture, as opposed to who was at the show.
                  Only offers the people already tagged on this show, so it's a
                  couple of taps rather than another name to type. */}
              {getFriends(form).length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div style={labelStyle}>Who's in this photo?</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {getFriends(form).map(n => {
                      const tagged = (form.photoTags || []).includes(n);
                      return (
                        <button
                          key={n}
                          onClick={() => update('photoTags', tagged ? (form.photoTags || []).filter(x => x !== n) : [...(form.photoTags || []), n])}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px 4px 4px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: tagged ? '#a78bfa' : '#0c0c14', color: tagged ? '#0c0c14' : '#6b6a8f', border: `1px solid ${tagged ? '#a78bfa' : '#2e2e50'}`, fontWeight: tagged ? 700 : 400 }}
                        >
                          <FriendAvatar name={n} size={20} />{n}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </> : (
              <button onClick={() => photoInputRef.current?.click()} disabled={photoBusy} style={{ width: '100%', aspectRatio: '16 / 5', background: 'none', border: '1px dashed #2e2e50', borderRadius: 12, color: 'var(--text-muted)', fontSize: 12, cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>{photoBusy ? 'Uploading…' : '📷 Add a photo'}</button>
            )}
            <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={async e => {
              const file = e.target.files?.[0]; e.target.value = '';
              if (!file) return;
              setPhotoBusy(true);
              try {
                const path = await uploadConcertPhoto(concert.id, file);
                if (form.photo) pendingPhotoDeletes.current.push(form.photo);
                setForm(f => ({ ...f, photo: path }));
              } catch (err) { onNotify(err.message || 'Upload failed', 'error'); }
              setPhotoBusy(false);
            }} />
          </> }] : []),

          /* ── WISHLIST STATUS (first card when editing a wish) ── */
          ...(form.wishlist !== undefined ? [{ title: 'Wishlist', content: <>
            <button onClick={() => {
              const goingToBought = form.wishlist;
              update('wishlist', !form.wishlist);
              if (goingToBought && form.date === '9999-12-31') update('date', '');
            }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'none', border: `1px solid ${form.wishlist ? '#1f1f35' : '#34d399'}`, borderRadius: 10, padding: '10px 14px', cursor: 'pointer', textAlign: 'left', marginBottom: 10 }}>
              <span style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${form.wishlist ? '#3d3564' : '#34d399'}`, background: form.wishlist ? 'none' : '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 11, color: '#0c0c14', lineHeight: 1 }}>{form.wishlist ? '' : '✓'}</span>
              <div>
                <div style={{ fontSize: 13, color: form.wishlist ? '#6b6a8f' : '#34d399', fontWeight: form.wishlist ? 400 : 700 }}>{form.wishlist ? 'No tickets yet' : 'Tickets bought ✓'}</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>{form.wishlist ? 'Tap to mark tickets as bought' : 'Tap to change back to want to go'}</div>
              </div>
            </button>
            {form.wishlist && (
              <div style={{ padding: '10px 12px', background: '#0a1a12', border: '1px solid #2a4a3a', borderRadius: 10 }}>
                <div style={{ fontSize: 10, color: '#34d399', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Ticket sale</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                  <div><div style={labelStyle}>Date</div><input type="date" value={(form.ticketSaleAt||'').slice(0,10)} onChange={e => update('ticketSaleAt', e.target.value ? e.target.value + (form.ticketSaleAt?.slice(10)||'T10:00') : '')} style={inputStyle} /></div>
                  <div><div style={labelStyle}>Time</div><input type="time" value={(form.ticketSaleAt||'').slice(11,16)||'10:00'} onChange={e => update('ticketSaleAt', ((form.ticketSaleAt||new Date().toISOString().slice(0,10)).slice(0,10)) + 'T' + e.target.value)} style={inputStyle} /></div>
                </div>
                <input aria-label="Ticket link (optional)" value={form.ticketSaleLink||''} onChange={e => update('ticketSaleLink', e.target.value)} placeholder="Ticket link (optional)" style={{ ...inputStyle, marginBottom: 8 }} />
                <input aria-label="Note (optional)" value={form.ticketSaleNote||''} onChange={e => update('ticketSaleNote', e.target.value)} placeholder="Note (optional)" style={inputStyle} />
              </div>
            )}
          </> }] : []),

          /* ── WAY OF ATTENDING ── */
          { title: 'Way of attending', content: <>
            <div style={{ display: 'flex', gap: 8, marginBottom: form.attendanceMode === 'online' ? 12 : 0 }}>
              <button onClick={() => update('attendanceMode', 'in_person')} style={{ flex: 1, padding: '8px', borderRadius: 8, fontSize: 13, cursor: 'pointer', background: form.attendanceMode !== 'online' ? '#1a1a30' : '#0c0c14', border: `1px solid ${form.attendanceMode !== 'online' ? '#a78bfa' : '#2e2e50'}`, color: form.attendanceMode !== 'online' ? '#a78bfa' : '#6b6a8f', fontWeight: form.attendanceMode !== 'online' ? 700 : 400, fontFamily: "'DM Sans',sans-serif" }}>📍 In person</button>
              <button onClick={() => update('attendanceMode', 'online')} style={{ flex: 1, padding: '8px', borderRadius: 8, fontSize: 13, cursor: 'pointer', background: form.attendanceMode === 'online' ? '#0a2a30' : '#0c0c14', border: `1px solid ${form.attendanceMode === 'online' ? ONLINE_COLOR : '#2e2e50'}`, color: form.attendanceMode === 'online' ? ONLINE_COLOR : '#6b6a8f', fontWeight: form.attendanceMode === 'online' ? 700 : 400, fontFamily: "'DM Sans',sans-serif" }}>💻 Online</button>
            </div>
            {form.attendanceMode === 'online' && (
              <>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  {[{ id: 'concert', label: 'Concert' }, { id: 'fanmeeting', label: 'Fanmeeting' }].map(t => (
                    <button key={t.id} onClick={() => update('onlineType', t.id)} style={{ flex: 1, padding: '7px', borderRadius: 8, fontSize: 12, cursor: 'pointer', background: (form.onlineType || 'concert') === t.id ? '#0a2a30' : '#0c0c14', border: `1px solid ${(form.onlineType || 'concert') === t.id ? ONLINE_COLOR : '#2e2e50'}`, color: (form.onlineType || 'concert') === t.id ? ONLINE_COLOR : '#6b6a8f', fontWeight: (form.onlineType || 'concert') === t.id ? 700 : 400, fontFamily: "'DM Sans',sans-serif" }}>{t.label}</button>
                  ))}
                </div>
                <div style={labelStyle}>Platform</div>
                <input aria-label="e.g. Beyond Live, Netflix, Weverse… (optional)" value={form.platform || ''} onChange={e => update('platform', e.target.value)} placeholder="e.g. Beyond Live, Netflix, Weverse… (optional)" style={inputStyle} />
              </>
            )}
          </> },

          /* ── SHOW ── */
          { title: form.type === 'festival' ? 'Festival' : 'Show', content: <>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              {[{id:"concert",label:"🎤 Concert"},{id:"festival",label:"🎪 Festival"}].map(t => (
                <button key={t.id} onClick={() => update("type", t.id)} style={{ flex:1, padding:"8px", borderRadius:8, fontSize:13, cursor:"pointer", background: form.type===t.id ? "#1a1a30" : "#0c0c14", border: `1px solid ${form.type===t.id ? "#a78bfa" : "#2e2e50"}`, color: form.type===t.id ? "#a78bfa" : "#6b6a8f", fontWeight: form.type===t.id ? 700 : 400, fontFamily:"'DM Sans',sans-serif" }}>{t.label}</button>
              ))}
            </div>
            <div style={labelStyle}>{form.type === 'festival' ? 'Festival name' : 'Artist'}</div>
            <input value={form.artist} onChange={e=>update("artist",e.target.value)} style={{ ...inputStyle, marginBottom: 10 }} />
            {form.type === 'festival' ? (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom: 10 }}>
                <div><div style={labelStyle}>Start date</div><input type="date" value={form.date} onChange={e=>update("date",e.target.value)} style={inputStyle} /></div>
                <div><div style={labelStyle}>End date</div><input type="date" value={form.endDate||""} onChange={e=>update("endDate",e.target.value)} style={inputStyle} /></div>
              </div>
            ) : (
              <><div style={labelStyle}>Date</div><input type="date" value={form.date} onChange={e=>update("date",e.target.value)} style={{ ...inputStyle, marginBottom: 10 }} /></>
            )}
            <div style={labelStyle}>{form.type === 'festival' ? 'Edition / year' : 'Tour'}</div>
            <input aria-label={form.type === 'festival' ? 'e.g. Lowlands 2024 (optional)' : 'Tour name (optional)'} value={form.tour || ""} onChange={e=>update("tour",e.target.value)} placeholder={form.type === 'festival' ? 'e.g. Lowlands 2024 (optional)' : 'Tour name (optional)'} style={inputStyle} />
          </> },

          /* ── VENUE ── */
          ...(form.attendanceMode !== 'online' ? [{ title: 'Venue', content: <>
            {(settings.savedVenues || []).length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                {(settings.savedVenues || []).map((v, i) => {
                  const active = form.venue === v.name && form.city === v.city && form.country === v.country;
                  return <button key={i} onClick={() => setForm(f => ({ ...f, venue: v.name, room: v.room || f.room, city: v.city, country: v.country }))} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: active ? '#a78bfa' : '#0c0c14', color: active ? '#0c0c14' : '#6b6a8f', border: `1px solid ${active ? '#a78bfa' : '#2e2e50'}`, fontWeight: active ? 700 : 400 }}>{v.name}{v.room ? ` · ${v.room}` : ''}</button>;
                })}
              </div>
            )}
            <div style={labelStyle}>Location</div>
            <input value={form.venue} onChange={e=>update("venue",e.target.value)} placeholder="Venue name" style={{ ...inputStyle, marginBottom: 8 }} />
            <input value={form.room||""} onChange={e=>update("room",e.target.value)} placeholder="Room / stage (optional)" style={{ ...inputStyle, marginBottom: 8 }} />
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom: 14 }}>
              <input aria-label="City" value={form.city} onChange={e=>update("city",e.target.value)} placeholder="City" style={inputStyle} />
              <input aria-label="Country" value={form.country} onChange={e=>update("country",e.target.value)} placeholder="Country" style={inputStyle} />
            </div>
            <div style={labelStyle}>Venue size</div>
            <DropdownSelect
              options={settings.venueSizes||[]}
              selected={form.venueSize||[]}
              onToggle={vs => update("venueSize", form.venueSize===vs ? null : vs)}
              placeholder="Select venue size..."
              onAddNew={v => { update("venueSize", v); setPendingTag({ value: v, settingsKey: 'venueSizes', label: 'venue sizes' }); }}
            />
          </> }] : []),

          /* ── LINEUP ── */
          { title: 'Lineup', content: <>
            <div style={labelStyle}>Seen as</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, justifyContent:"center", marginBottom: 14 }}>
              {["Headliner","Support","Guest","Festival"].map(opt => (
                <button key={opt} onClick={() => update("seenAs", form.seenAs === opt ? null : opt)} style={{ padding:"4px 10px", borderRadius:99, fontSize:12, cursor:"pointer", background: form.seenAs === opt ? "#a78bfa" : "#0c0c14", color: form.seenAs === opt ? "#0c0c14" : "#6b6a8f", border: `1px solid ${form.seenAs === opt ? "#a78bfa" : "#2e2e50"}`, fontWeight: form.seenAs === opt ? 700 : 400 }}>{opt}</button>
              ))}
            </div>
            <div style={labelStyle}>Support acts</div>
            {(form.support || []).length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
                {(form.support || []).map(s => {
                  const name = getSupportName(s); const role = getSupportRole(s);
                  const toggleRole = () => setForm(f => ({ ...f, support: f.support.map(x => getSupportName(x) === name ? { ...(typeof x === 'object' ? x : {}), name, role: getSupportRole(x) === 'guest' ? 'support' : 'guest' } : x) }));
                  return (
                    <span key={name} style={{ display:"flex", alignItems:"center", gap:4, background:"#1a1a30", border:"1px solid #2e2e50", borderRadius:99, padding:"3px 10px", fontSize:12, color:"#a78bfa" }}>
                      {name}
                      <button onClick={toggleRole} style={{ fontSize:9, color: role==='guest' ? "#f472b6" : "#4a4870", fontFamily:"'DM Mono',monospace", padding:"1px 4px", background: role==='guest' ? "#1a1030" : "none", borderRadius:99, border:`1px solid ${role==='guest' ? "#f472b6" : "#2e2e50"}`, cursor:"pointer", lineHeight:1.4 }}>{role}</button>
                      <button onClick={() => removeSupport(s)} style={{ background:"none", border:"none", color:"#6b6a8f", cursor:"pointer", fontSize:13, padding:0, lineHeight:1 }}>×</button>
                    </span>
                  );
                })}
              </div>
            )}
            <div style={{ display:"flex", gap:6, marginBottom:6 }}>
              {['support','guest'].map(r => (
                <button key={r} onClick={() => setSupportRole(r)} style={{ padding:"3px 10px", borderRadius:99, fontSize:11, cursor:"pointer", background: supportRole===r ? "#a78bfa" : "#0c0c14", color: supportRole===r ? "#0c0c14" : "#6b6a8f", border:`1px solid ${supportRole===r ? "#a78bfa" : "#2e2e50"}`, fontWeight: supportRole===r ? 700 : 400, fontFamily:"'DM Mono',monospace" }}>{r}</button>
              ))}
            </div>
            <div style={{ display:"flex", gap:8, marginBottom: 14 }}>
              <input value={supportInput} onChange={e=>setSupportInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addSupport()} placeholder="Add support act..." style={{ ...inputStyle, flex:1 }} />
              <button onClick={() => addSupport()} style={{ background:"none", border:"1px solid #2a4a3a", borderRadius:6, color:"#a78bfa", fontSize:11, padding:"0 12px", cursor:"pointer" }}>+</button>
            </div>
            <div style={labelStyle}>Genre</div>
            <DropdownSelect
              options={settings.genres||[]}
              selected={getGenres(form)}
              onToggle={g => { const cur=getGenres(form); const next=cur.includes(g)?cur.filter(x=>x!==g):[...cur,g]; update("genre", next.length===0?null:next.length===1?next[0]:next); }}
              multi
              placeholder="Select genre(s)..."
              onAddNew={v => { const cur=getGenres(form); update("genre", [...cur, v]); setPendingTag({ value: v, settingsKey: 'genres', label: 'genres' }); }}
            />
            {!isFestival && (
              <>
                <div style={labelStyle}>Subgenre</div>
                <DropdownSelect
                  options={settings.subgenres||[]}
                  selected={form.subgenre||[]}
                  onToggle={g => update("subgenre", form.subgenre===g ? null : g)}
                  placeholder="Select subgenre..."
                  accentColor="#38bdf8"
                  onAddNew={v => { update("subgenre", v); setPendingTag({ value: v, settingsKey: 'subgenres', label: 'subgenres' }); }}
                />
                <div style={labelStyle}>Language</div>
                <DropdownSelect
                  options={settings.languages||[]}
                  selected={Array.isArray(form.language) ? form.language : form.language ? [form.language] : []}
                  onToggle={l => { const langs = Array.isArray(form.language) ? form.language : form.language ? [form.language] : []; update("language", langs.includes(l) ? langs.filter(x=>x!==l) : [...langs, l]); }}
                  multi
                  placeholder="Select language(s)..."
                  onAddNew={v => { const langs = Array.isArray(form.language) ? form.language : form.language ? [form.language] : []; update("language", [...langs, v]); setPendingTag({ value: v, settingsKey: 'languages', label: 'languages' }); }}
                />
              </>
            )}
            <div style={labelStyle}>Tags</div>
            <DropdownSelect
              options={settings.showTags || ['Cried']}
              selected={form.tags || []}
              onToggle={t => update("tags", (form.tags || []).includes(t) ? (form.tags || []).filter(x => x !== t) : [...(form.tags || []), t])}
              multi
              placeholder="Select tags..."
              accentColor="#f472b6"
              onAddNew={v => { update("tags", [...(form.tags || []), v]); setPendingTag({ value: v, settingsKey: 'showTags', label: 'tags' }); }}
            />
            {(form.tags || []).includes('Cried') && getSongList(form.setlist).length > 0 && (
              <div style={{ marginTop: 4, marginBottom: 4 }}>
                <div style={{ ...labelStyle, fontSize: 11, color: '#8b89cf' }}>💧 Which song?</div>
                <select value={form.criedSong || ''} onChange={e => update('criedSong', e.target.value || null)} style={{
                  width: '100%', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8,
                  color: form.criedSong ? '#c4c2f0' : '#4a4870', fontSize: 13, padding: '8px 10px',
                  fontFamily: "'DM Sans', sans-serif", WebkitAppearance: 'none', appearance: 'none'
                }}>
                  <option value="">Not sure / whole show</option>
                  {getSongList(form.setlist).map((s, i) => <option key={i} value={getSongName(s)}>{getSongName(s)}</option>)}
                </select>
              </div>
            )}
            {(() => {
              const favoriteCount = concerts.filter(c => c.favorite && c.id !== concert.id).length;
              const atLimit = favoriteCount >= 5 && !form.favorite;
              return (
                <button onClick={() => !atLimit && update('favorite', !form.favorite)} disabled={atLimit} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: `1px solid ${form.favorite ? '#facc15' : '#2e2e50'}`, borderRadius: 8, padding: '8px 12px', cursor: atLimit ? 'default' : 'pointer', opacity: atLimit ? 0.5 : 1, marginTop: 4 }}>
                  <span style={{ fontSize: 14, color: form.favorite ? '#facc15' : '#6b6a8f' }}>★</span>
                  <span style={{ fontSize: 12, color: form.favorite ? '#facc15' : '#6b6a8f', fontFamily: "'DM Mono', monospace" }}>
                    {form.favorite ? 'One of your all-time favorites' : atLimit ? "All-time faves are full (5/5) — remove one first" : 'Mark as an all-time favorite'}
                  </span>
                </button>
              );
            })()}
          </> },

          /* ── YOUR EXPERIENCE ── */
          { title: past ? 'Your experience' : 'Going', content: <>
            <div style={labelStyle}>{past?'Went with':'Going with'}</div>
            {past && (settings.friendGroups || []).length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                {(settings.friendGroups || []).map((g, i) => {
                  const active = g.friends.every(f => form.friends.includes(f));
                  return <button key={i} onClick={() => setForm(f => ({ ...f, friends: [...new Set([...f.friends, ...g.friends])], solo: false }))} style={{ padding:"4px 10px", borderRadius:99, fontSize:12, cursor:"pointer", background: active ? "#818cf8" : "#0c0c14", color: active ? "#0c0c14" : "#6b6a8f", border:`1px solid ${active ? "#818cf8" : "#2e2e50"}`, fontWeight: active ? 700 : 400 }}>{g.name}</button>;
                })}
              </div>
            )}
            {visibleFriends.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                {visibleFriends.map(name => (
                  <button key={name} onClick={() => toggleFriend(name)} style={{ padding:"4px 10px", borderRadius:99, fontSize:12, cursor:"pointer", background: form.friends.includes(name) ? "#a78bfa" : "#0c0c14", color: form.friends.includes(name) ? "#0c0c14" : "#6b6a8f", border:`1px solid ${form.friends.includes(name) ? "#a78bfa" : "#2e2e50"}`, fontWeight: form.friends.includes(name) ? 700 : 400 }}>{name}</button>
                ))}
              </div>
            )}
            <div style={{ display:"flex", gap:8, marginBottom: 8 }}>
              <input aria-label="Search friend..." value={friendInput} onChange={e=>setFriendInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter" && exactFriend)addCustomFriend()}} placeholder="Search friend..." style={{ flex:1, background:"#0c0c14", border:"1px solid #2a4a3a", borderRadius:8, color:"#c4c2f0", padding:"6px 10px", fontFamily:"'DM Mono',monospace", fontSize:12 }} />
              {friendInput.trim() && <button onClick={addCustomFriend} style={{background:'none',border:'1px solid #2e2e50',borderRadius:8,color:'#a78bfa',fontSize:12,padding:'8px 12px',cursor:'pointer'}}>{exactFriend?'Select':'Create friend'}</button>}
            </div>
            {form.friends.length>0 && <div style={{fontSize:12,color:'#9491b8',margin:'6px 0 10px'}}>Selected: {form.friends.map(name=><button key={name} onClick={()=>toggleFriend(name)} style={{background:'none',border:0,color:'#a78bfa',padding:'6px'}}>{name} ×</button>)}</div>}
            <button onClick={()=>setForm(f=>({...f,solo:!f.solo,friends:[]}))} style={{ padding:"5px 12px", borderRadius:99, fontSize:12, cursor:"pointer", background: form.solo ? "#a78bfa" : "#0c0c14", color: form.solo ? "#0c0c14" : "#6b6a8f", border:`1px solid ${form.solo ? "#a78bfa" : "#2e2e50"}`, fontWeight: form.solo ? 700 : 400 }}>solo</button>
            {past && <div style={{ marginTop: 14 }}>
              <div style={labelStyle}>Rating</div>
              <StarRating value={form.rating} onChange={v => update("rating", v)} max={settings.ratingSystem || 5} />
            </div>}
          </> },

          /* ── FINANCIAL ── */
          { title: 'Tickets', content: <>
            {!isFestival && (
              <>
                <div style={labelStyle}>Ticket type</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {(settings.ticketTypes || ['GA','GC','Seated']).map(t => <button key={t} onClick={() => update('ticketType', form.ticketType === t ? null : t)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: form.ticketType === t ? '#a78bfa' : '#0c0c14', color: form.ticketType === t ? '#0c0c14' : '#6b6a8f', border: `1px solid ${form.ticketType === t ? '#a78bfa' : '#2e2e50'}`, fontWeight: form.ticketType === t ? 700 : 400 }}>{t}</button>)}
                </div>
                <div style={labelStyle}>Add-ons</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                  {(settings.ticketAddons || ['Barricade','VIP','Soundcheck','Hi-touch','Send-off','Early entry']).map(a => { const on = (form.ticketAddons || []).includes(a); return <button key={a} onClick={() => update('ticketAddons', on ? (form.ticketAddons || []).filter(x => x !== a) : [...(form.ticketAddons || []), a])} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: on ? '#f472b6' : '#0c0c14', color: on ? '#0c0c14' : 'var(--text-muted)', border: `1px solid ${on ? '#f472b6' : '#2e2e50'}`, fontWeight: on ? 700 : 400 }}>{a}</button>; })}
                </div>
              </>
            )}
            <TicketsFields value={form.tickets} onChange={v => update('tickets', v)} labelStyle={labelStyle} inputStyle={inputStyle} />
            <label style={{display:'block',fontSize:12,color:'#9491b8',marginTop:12}}>Ticket website<input type="url" value={form.ticketSaleLink||''} onChange={e=>update('ticketSaleLink',e.target.value)} style={{...inputStyle,marginTop:6}} /></label>
            {!past && <><label style={{display:'block',fontSize:12,color:'#9491b8',marginTop:12}}>My ticket link<input type="url" value={form.ticketAccessUrl||''} onChange={e=>update('ticketAccessUrl',e.target.value)} style={{...inputStyle,marginTop:6}} /></label><label style={{display:'block',fontSize:12,color:'#9491b8',marginTop:12}}>Where to find it<textarea rows={2} value={form.ticketAccessNote||''} onChange={e=>update('ticketAccessNote',e.target.value)} placeholder="e.g. In the Ticketmaster app" style={{...inputStyle,marginTop:6,resize:'vertical'}} /></label></>}
          </> },
          { title: 'Financial', content: <>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: 8 }}>
              <div style={labelStyle}>Merch</div>
              <button onClick={addMerchItem} style={{ background:"none", border:"1px solid #2a4a3a", borderRadius:6, color:"#a78bfa", fontSize:11, padding:"3px 10px", cursor:"pointer", fontFamily:"'DM Mono',monospace" }}>+ Add item</button>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {(form.merch || []).map((m, i) => (
                <div key={i} style={{ display:"flex", gap:8, alignItems:"center" }}>
                  <div style={{ flex:1, position:"relative" }}>
                    <select value={merchCategories.includes(m.item) ? m.item : "__custom__"} onChange={e => updateMerch(i, "item", e.target.value)} style={{ ...inputStyle, width:"100%", appearance:"none", paddingRight:24 }}>
                      {merchCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                      <option value="__custom__">Custom...</option>
                    </select>
                    <span style={{ position:"absolute", right:8, top:"50%", transform:"translateY(-50%)", color:"#6b6a8f", fontSize:10, pointerEvents:"none" }}>▾</span>
                  </div>
                  {(!merchCategories.includes(m.item) || m.item === "") && (
                    <input
                      value={m.item === "__custom__" ? "" : m.item}
                      placeholder="Custom item..."
                      onChange={e => updateMerch(i, "item", e.target.value)}
                      onBlur={e => {
                        const v = e.target.value.trim();
                        if (v && !merchCategories.some(c => c.toLowerCase() === v.toLowerCase())) setPendingTag({ value: v, settingsKey: 'merchCategories', label: 'merch tags' });
                      }}
                      style={{ ...inputStyle, flex:1 }} autoFocus
                    />
                  )}
                  <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                    <span style={{ color:"#6b6a8f", fontSize:12 }}>€</span>
                    <input type="number" value={m.price} placeholder="0" onChange={e => updateMerch(i, "price", e.target.value)} style={{ ...inputStyle, width:70 }} />
                  </div>
                  <button onClick={() => removeMerch(i)} style={{ background:"none", border:"none", color:"#4a6a5a", fontSize:16, cursor:"pointer", padding:0 }}>×</button>
                </div>
              ))}
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop: 16, marginBottom: 8 }}>
              <div style={labelStyle}>Other costs</div>
              <button onClick={addOtherCost} style={{ background:"none", border:"1px solid #2a4a3a", borderRadius:6, color:"#a78bfa", fontSize:11, padding:"3px 10px", cursor:"pointer", fontFamily:"'DM Mono',monospace" }}>+ Add cost</button>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {(form.otherCosts || []).map((c, i) => (
                <div key={i} style={{ display:"flex", gap:8, alignItems:"center" }}>
                  <div style={{ flex:1, position:"relative" }}>
                    <select value={otherCostCategories.includes(c.name) ? c.name : "__custom__"} onChange={e => updateOtherCost(i, "name", e.target.value)} style={{ ...inputStyle, width:"100%", appearance:"none", paddingRight:24 }}>
                      {otherCostCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                      <option value="__custom__">Custom...</option>
                    </select>
                    <span style={{ position:"absolute", right:8, top:"50%", transform:"translateY(-50%)", color:"#6b6a8f", fontSize:10, pointerEvents:"none" }}>▾</span>
                  </div>
                  {(!otherCostCategories.includes(c.name) || c.name === "") && (
                    <input
                      value={c.name === "__custom__" ? "" : c.name}
                      placeholder="Custom name..."
                      onChange={e => updateOtherCost(i, "name", e.target.value)}
                      onBlur={e => {
                        const v = e.target.value.trim();
                        if (v && !otherCostCategories.some(cat => cat.toLowerCase() === v.toLowerCase())) setPendingTag({ value: v, settingsKey: 'otherCostCategories', label: 'other cost categories' });
                      }}
                      style={{ ...inputStyle, flex:1 }} autoFocus
                    />
                  )}
                  <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                    <span style={{ color:"#6b6a8f", fontSize:12 }}>€</span>
                    <input type="number" value={c.price} placeholder="0" onChange={e => updateOtherCost(i, "price", e.target.value)} style={{ ...inputStyle, width:70 }} />
                  </div>
                  <button onClick={() => removeOtherCost(i)} style={{ background:"none", border:"none", color:"#4a6a5a", fontSize:16, cursor:"pointer", padding:0 }}>×</button>
                </div>
              ))}
            </div>
          </> },

          /* ── NOTES ── */
          { title: 'Notes', content: <>
            <textarea aria-label="Notes for the day" value={form.notes || ''} onChange={e => update('notes', e.target.value)} rows={3} style={{...inputStyle,resize:'vertical'}} placeholder="Any notes..." />
          </> },


        ].filter(({title})=>past || title!=='Photo').map(({ title, content }) => (
          <div key={title} hidden={(!past && ['Notes','Going'].includes(title) ? 'show' : !past && title==='Tickets' ? 'tickets' : editorSectionTab(title)) !== editorTab} style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "16px", marginBottom: 12 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: "#e2e0ff", marginBottom: 14, paddingBottom: 10, borderBottom: "1px solid #1a1a2e" }}>{title}</div>
            {content}
          </div>
        ))}

        {editorTab === 'show' && !form.wishlist && <ShowMemberLineups concert={form} settings={settings} editing
          onChange={lineups => update('memberLineups', lineups)} />}

        {/* Acts — festivals only */}
        {editorTab === 'setlist' && form.type === 'festival' && (
          <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "16px", marginBottom: 12 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: "#e2e0ff", marginBottom: 14, paddingBottom: 10, borderBottom: "1px solid #1a1a2e" }}>Acts seen</div>
            <FestivalActsSection
              acts={form.acts || []}
              onChange={v => update('acts', v)}
              startDate={form.date}
              endDate={form.endDate}
              ratingMax={settings.ratingSystem || 5}
              allArtists={allArtists}
            />
          </div>
        )}

        {/* Setlist — concerts only, editable in edit mode */}
        {editorTab === 'setlist' && form.type !== 'festival' && (() => {
          const roleConfig = {
            headliner: { color: '#a78bfa', bg: '#1a1a30' },
            support:   { color: '#818cf8', bg: '#131328' },
          };
          const performers = [
            ...(form.support || []).filter(s => getSupportRole(s) !== 'guest').map(s => {
              const name = getSupportName(s); const role = getSupportRole(s);
              return { key: name, name, role,
                songs: normalizeSetlistRows((form.supportSetlists || {})[name]),
                onSaveSetlist: (ns) => setForm(f => withCriedTag({ ...f, supportSetlists: { ...(f.supportSetlists || {}), [name]: ns } })) };
            }),
            { key: '__headliner__', name: form.artist, role: 'headliner',
              songs: normalizeSetlistRows(form.setlist),
              onSaveSetlist: (s) => update('setlist', s) },
          ];
          const { unassigned } = placeLegacyGuests(form.setlist, form.supportSetlists, overviewGuests(form));
          return (
            <div style={{ marginBottom: 24 }}>
              <div style={labelStyle}>Setlist</div>
              {unassigned.length > 0 && <details style={{ color: '#9491b8', fontSize: 12, marginBottom: 10 }}>
                <summary>Guest songs to assign</summary>
                <p>Add the song if needed, then open it and select its guest.</p>
                <ul>{unassigned.map(({guest, song}, index) => <li key={index}>{song} · {guest}</li>)}</ul>
              </details>}
              {performers.map(({ key, name, role, songs, onSaveSetlist: save }) => {
                const { color, bg } = roleConfig[role] || roleConfig.support;
                return (
                  <div key={key} style={{ marginBottom: 6 }}>
                    <div style={{
                      width: '100%', textAlign: 'left', background: '#13131f',
                      border: '1px solid #1f1f35', borderLeft: `3px solid ${color}`,
                      borderRadius: 10, padding: '10px 14px',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 9, color, fontFamily: "'DM Mono', monospace", padding: '1px 5px', background: bg, borderRadius: 99, textTransform: 'uppercase', letterSpacing: '0.05em', flexShrink: 0 }}>{role}</span>
                        <span style={{ color: '#c4c2f0', fontSize: 13, fontWeight: 500 }}>{name}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        {songs.length > 0
                          ? <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace" }}>♫ {getSongList(songs).length}</span>
                          : <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace" }}>+ setlist</span>}
                      </div>
                    </div>
                    {(
                      <div style={{ marginTop: 6, paddingLeft: 12, borderLeft: `2px solid ${color}44` }}>
                        {songs.length > 0 && settings.spotifyAccessToken && (
                          <button
                            onClick={() => setSpotifyMatcher({ songs, artist: name, onSave: save })}
                            style={{ background: 'none', border: '1px solid #1DB95444', borderRadius: 6, color: '#1DB954', fontSize: 10, padding: '3px 10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace", marginBottom: 8, display: 'block' }}
                          >
                            {songs.every(s => s && typeof s === 'object' && s.spotifyId)
                              ? 'Manage Spotify links →'
                              : 'Link to Spotify →'}
                          </button>
                        )}
                        <SetlistSection
                          concert={form} settings={settings}
                          overrideSongs={songs}
                          overrideArtist={key === '__headliner__' ? undefined : name}
                          onSaveSetlist={save}
                          allArtists={allArtists}
                          onSetCriedSong={name => update('criedSong', name)}
                          criedSong={form.criedSong}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Delete */}
        {editorTab === 'show' && onDelete && (
          <div style={{ marginTop: 8, paddingTop: 20, borderTop: "1px solid #1a1a2e" }}>
            {!deleteConfirm ? (
              <button onClick={()=>setDeleteConfirm(true)} style={{
                width:"100%", padding:"10px", borderRadius:8, fontSize:12, cursor:"pointer",
                background:"none", border:"1px solid #2e2e50", color:"#4a4870",
                fontFamily:"'DM Mono',monospace"
              }}>Delete concert</button>
            ) : (
              <div style={{ background:"#1a0a0a", border:"1px solid #4a1a1a", borderRadius:8, padding:"14px" }}>
                <div style={{ fontSize:13, color:"#f472b6", marginBottom:12 }}>Delete this concert? This can't be undone.</div>
                <div style={{ display:"flex", gap:8 }}>
                  <button onClick={()=>setDeleteConfirm(false)} style={{ flex:1, padding:"8px", borderRadius:8, fontSize:12, cursor:"pointer", background:"none", border:"1px solid #2e2e50", color:"#6b6a8f", fontFamily:"'DM Mono',monospace" }}>Cancel</button>
                  <button onClick={async ()=>{ const result = await onDelete(concert.id); if (result?.error || !result?.undoOffered) onNotify(result?.error ? 'Could not delete show' : 'Show deleted', result?.error ? 'error' : 'success'); if (!result?.error) onClose(); }} style={{ flex:1, padding:"8px", borderRadius:8, fontSize:12, cursor:"pointer", background:"#f472b6", border:"none", color:"#0c0c14", fontFamily:"'DM Mono',monospace", fontWeight:700 }}>Delete</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {spotifyMatcher && (
        <SpotifyMatcher
          artist={spotifyMatcher.artist}
          songs={spotifyMatcher.songs}
          concerts={concerts}
          settings={settings}
          saveSettings={onUpdateSettings || (() => {})}
          onSave={spotifyMatcher.onSave}
          onClose={() => setSpotifyMatcher(null)}
        />
      )}
      {pendingTag && (
        <SaveTagPrompt
          value={pendingTag.value}
          label={pendingTag.label}
          onDismiss={() => setPendingTag(null)}
          onConfirm={() => {
            if (onUpdateSetting) onUpdateSetting(pendingTag.settingsKey, [...(settings[pendingTag.settingsKey] || []), pendingTag.value.trim()]);
            setPendingTag(null);
          }}
        />
      )}
    </div>
  );
}

// Expandable section header. Works uncontrolled (defaultOpen) or controlled — pass
// both `open` and `onToggle` when the caller needs accordion behaviour across
// several sections.
// * `subtitle` is { label, color } and shows only while closed — so a collapsed
// * section can still say whether it needs attention.
function Collapsible({ title, icon, defaultOpen = true, children, open: controlledOpen, onToggle, subtitle = null }) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const toggle = onToggle || (() => setInternalOpen(o => !o));
  return (
    <div style={{ marginBottom: 8 }}>
      <button onClick={toggle} style={{
        width: "100%", background: "#111119", border: "none", borderRadius: 12, cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 12px",
      }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {icon && <SettingsSectionIcon id={icon} />}
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600, color: open ? "#e2e0ff" : "#c4c2f0" }}>{title}</span>
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
          {!open && subtitle && <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: subtitle.color || "#6b6a8f" }}>{subtitle.label}</span>}
          <span style={{ color: 'var(--text-muted)', fontSize: 12, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.2s", display: "inline-block" }}>▾</span>
        </span>
      </button>
      {open && <div style={{ paddingTop: 6 }}>{children}</div>}
    </div>
  );
}

// The Stats tab. Three sub-tabs live under it — "summary" (headline numbers and
// highlight blocks), "charts" (grouped by CHART_GROUP_IDS), and "friends", which
// simply delegates to FriendsView.
// * Every figure is derived on each render from the raw `concerts` array; nothing
// * is precomputed or cached. That keeps stats trivially correct after any edit,
// * at the cost of recomputing the whole library on each keystroke elsewhere.
// * `statsTab` / `chartGroup` are lifted into ConcertTracker rather than held here
// * so returning to the tab restores where you were.
// * Users can hide individual charts, whole chart groups and summary blocks; those
// * live in settings.hiddenCharts / hiddenChartGroups / hiddenSummaryBlocks.
// ! Financial figures here read c.ticketPrice directly rather than ticketTotal(c),
// ! so shows entered with only itemized `tickets` are counted as free. See the
// ! note on ticketTotal in the HELPERS block.
function StatsView({ concerts, settings = {}, onNavigate = () => {}, onUpdateSetting = () => {}, onSaveConcert = () => {}, onSaveConcertQuiet = () => {}, statsTab, setStatsTab, chartGroup, setChartGroup, onOpen = () => {}, onNotify = () => {}, initialSelectedFriend = null, onInitialFriendConsumed = () => {}, onRememberFriend = () => {}, hideTabs = false, fillHeight = false, badges = null }) {
  const {
    topArtistsRows = 6, topFriendsRows = 8,
    topVenuesRows = 5, topExpensiveRows = 10,
    defaultStatsTab = "summary"
  } = settings;
  const [chartType, setChartType] = useState('all');
  const typeMatch = c => chartType === 'all' || c.type === (chartType === 'festivals' ? 'festival' : 'concert');
  const pastAll = concerts.filter(c => !isWish(c) && isPast(c.date));
  const concertsT = concerts.filter(c => !isWish(c) && typeMatch(c));
  const past = pastAll.filter(typeMatch);
  const shows = past.filter(c => c.type === "concert");
  const festivals = past.filter(c => c.type === "festival");
  const solo = past.filter(c => getFriends(c).length === 0);
  const withFriends = past.filter(c => getFriends(c).length > 0);

  const totalSpent = past.reduce((sum, c) => {
    const ticket = c.ticketPrice || 0;
    const merch = (c.merch || []).reduce((s, m) => s + (parseFloat(m.price) || 0), 0);
    return sum + ticket + merch;
  }, 0);

  // Artists frequency (headliner + support + guest + festival acts)
  const artistCount = {};
  past.forEach(c => {
    if (c.type !== 'festival') {
      const key = c.artist.trim();
      if (!artistCount[key]) artistCount[key] = { headliner: 0, support: 0, guest: 0, festival: 0 };
      artistCount[key].headliner += 1;
    }
    (c.support || []).forEach(s => {
      const name = getSupportName(s).trim();
      const role = getSupportRole(s);
      if (!artistCount[name]) artistCount[name] = { headliner: 0, support: 0, guest: 0, festival: 0 };
      artistCount[name][role] = (artistCount[name][role] || 0) + 1;
    });
    (c.acts || []).forEach(act => {
      const name = (act.name || '').trim();
      if (!artistCount[name]) artistCount[name] = { headliner: 0, support: 0, guest: 0, festival: 0 };
      artistCount[name].festival = (artistCount[name].festival || 0) + 1;
    });
  });
  const topArtists = Object.entries(artistCount)
    .map(([name, counts]) => [name, counts])
    .sort((a, b) => {
      const totA = a[1].headliner + a[1].support + a[1].guest + (a[1].festival || 0);
      const totB = b[1].headliner + b[1].support + b[1].guest + (b[1].festival || 0);
      return totB - totA;
    })
    .slice(0, topArtistsRows);

  // Songs frequency — grouped by song + artist (covers attributed to the original artist)
  const songCount = {};
  past.forEach(c => {
    const tally = (song, performer) => {
      const n = getSongName(song); if (!n) return;
      const cov = getSongCover(song);
      const a = (typeof cov === 'string' && cov) || performer || '';
      const k = `${n}\u0000${a}`;
      if (!songCount[k]) songCount[k] = { name: n, artist: a, count: 0 };
      songCount[k].count += 1;
    };
    getSongList(c.setlist).forEach(song => tally(song, c.artist));
    Object.entries(c.supportSetlists || {}).forEach(([artistName, songs]) => getSongList(songs).forEach(song => tally(song, artistName)));
  });
  const topSongsRows = settings.topSongsRows || 10;

  // All covers witnessed
  const coversList = [];
  past.forEach(c => {
    const collect = (songList, performer) => getSongList(songList).forEach(song => {
      const cov = getSongCover(song);
      if (cov) coversList.push({ name: getSongName(song), performer, original: typeof cov === 'string' ? cov : null, concert: c });
    });
    collect(c.setlist, c.artist);
    Object.entries(c.supportSetlists || {}).forEach(([a, songs]) => collect(songs, a));
  });

  // Friends frequency
  const friendCount = {};
  past.forEach(c => getFriends(c).forEach(f => { friendCount[f] = (friendCount[f] || 0) + 1; }));

  // Venues
  const venueCount = {};
  past.forEach(c => { venueCount[c.venue] = (venueCount[c.venue] || 0) + 1; });

  const venueRoomCount = {};
  past.forEach(c => {
    const key = c.room ? `${c.venue} · ${c.room}` : c.venue;
    venueRoomCount[key] = (venueRoomCount[key] || 0) + 1;
  });

  // Countries
  const countryCount = {};
  past.forEach(c => { const k = (c.country || '').trim(); countryCount[k] = (countryCount[k] || 0) + 1; });

  // Years
  const yearCount = {};
  const yearSpend = {};
  const yearConcertSpend = {};
  const yearFestivalSpend = {};
  past.forEach(c => {
    const y = getYear(c.date);
    yearCount[y] = (yearCount[y] || 0) + 1;
    const spent = (c.ticketPrice || 0) + (c.merch || []).reduce((s,m) => s + (parseFloat(m.price)||0), 0) + extraCostTotal(c);
    yearSpend[y] = (yearSpend[y] || 0) + spent;
    if (c.type === 'festival') yearFestivalSpend[y] = (yearFestivalSpend[y] || 0) + spent;
    else yearConcertSpend[y] = (yearConcertSpend[y] || 0) + spent;
  });
  const years = Object.keys(yearCount).sort();

  // Year counts including upcoming
  const allYearCount = {};
  const upcomingYearCount = {};
  concertsT.forEach(c => {
    const y = getYear(c.date);
    allYearCount[y] = (allYearCount[y] || 0) + 1;
    if (!isPast(c.date)) upcomingYearCount[y] = (upcomingYearCount[y] || 0) + 1;
  });

  // Month counts including upcoming — respects chartType filter via concertsT
  const allYearMonthCount = {};
  concertsT.forEach(c => {
    const m = parseInt(c.date.split("-")[1]) - 1;
    const y = getYear(c.date);
    if (!allYearMonthCount[y]) allYearMonthCount[y] = {};
    allYearMonthCount[y][m] = (allYearMonthCount[y][m] || 0) + 1;
  });

  // Avg ticket price per year
  const yearTicketSum = {};
  const yearTicketCount = {};
  past.filter(c => c.ticketPrice).forEach(c => {
    const y = getYear(c.date);
    yearTicketSum[y] = (yearTicketSum[y] || 0) + c.ticketPrice;
    yearTicketCount[y] = (yearTicketCount[y] || 0) + 1;
  });

  // Merch per year
  const yearMerchSpend = {};
  const yearOtherSpend = {};
  const totalTickets = past.reduce((sum,c) => sum + (c.ticketPrice||0), 0);


  const monthCount = {};
  const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const yearMonthCount = {};
  past.forEach(c => {
    const m = parseInt(c.date.split("-")[1]) - 1;
    const y = getYear(c.date);
    monthCount[m] = (monthCount[m] || 0) + 1;
    if (!yearMonthCount[y]) yearMonthCount[y] = {};
    yearMonthCount[y][m] = (yearMonthCount[y][m] || 0) + 1;
  });


  // Cumulative shows over time
  const sortedPast = [...past].sort((a,b) => a.date.localeCompare(b.date));
  const cumulative = sortedPast.map((c, i) => ({ date: c.date.slice(0,7), count: i+1, artist: c.artist }));

  // Venue size buckets (field-based, dynamic)
  const venueSizeCount = {};
  past.forEach(c => {
    const sz = c.type === "festival" ? "Festival" : c.venueSize;
    if (sz) venueSizeCount[sz] = (venueSizeCount[sz] || 0) + 1;
  });
  const venueEntries = Object.entries(venueSizeCount).sort((a,b) => b[1]-a[1]);


  // Genre breakdown
  const genreCount = {};
  past.forEach(c => { getGenres(c).forEach(g => { genreCount[g] = (genreCount[g] || 0) + 1; }); });
  const topGenres = Object.entries(genreCount).sort((a,b) => b[1]-a[1]);
  const subgenreCount = {};
  past.forEach(c => { if (c.subgenre) subgenreCount[c.subgenre] = (subgenreCount[c.subgenre] || 0) + 1; });

  // Ratings
  const rated = past.filter(c => c.rating);
  const avgRating = rated.length ? (rated.reduce((s,c) => s + c.rating, 0) / rated.length).toFixed(1) : null;
  const ratingDist = {1:0,2:0,3:0,4:0,5:0};
  rated.forEach(c => { ratingDist[c.rating]++; });

  // Merch stats
  const allMerchItems = past.flatMap(c => (c.merch || []).map(m => ({ ...m, artist: c.artist, date: c.date })));

  // Item type frequency (normalize to lowercase)
  const itemTypeCount = {};
  allMerchItems.forEach(m => {
    if (!m.item) return;
    const key = m.item.toLowerCase().trim();
    itemTypeCount[key] = (itemTypeCount[key] || 0) + 1;
  });


  // Merch spend per artist
  const artistMerchSpend = {};
  past.forEach(c => {
    const spend = (c.merch || []).reduce((s,m) => s + (parseFloat(m.price)||0), 0);
    if (spend > 0) artistMerchSpend[c.artist] = (artistMerchSpend[c.artist] || 0) + spend;
  });

  // Friends group-size distribution
  const groupSizeDist = {};
  past.forEach(c => {
    const n = getFriends(c).length;
    const key = n >= 6 ? "6+" : String(n);
    groupSizeDist[key] = (groupSizeDist[key] || 0) + 1;
  });

  // Average rating per year
  const ratingByYear = {};
  rated.forEach(c => {
    const y = getYear(c.date);
    if (!ratingByYear[y]) ratingByYear[y] = { sum: 0, count: 0 };
    ratingByYear[y].sum += c.rating;
    ratingByYear[y].count++;
  });


  // Financial and Year-in-pixels have been retired: Financial's most useful
  // piece (spending over time) is now an always-visible monthly chart embedded
  // directly on Summary, and Year in pixels didn't have a natural home elsewhere.
  const CHART_GROUPS = [];

  useBackButton(() => setStatsTab("summary"), statsTab === "charts" || statsTab === "badges" || statsTab === "review");
  const swipeTouchStart = useRef({ x: 0, y: 0, t: 0 });
  const [selectedChart, setSelectedChart] = useRememberedState('StatsView.selectedChart',"artists");
  const [selectedSong, setSelectedSong] = useRememberedState('StatsView.selectedSong',null);
  const [selectedVenue, setSelectedVenue] = useRememberedState('StatsView.selectedVenue',null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  useBackButton(() => setSelectedSong(null), selectedSong !== null);
  useBackButton(() => setSelectedVenue(null), selectedVenue !== null);
  const [chartOptions, setChartOptions] = useState({});
  const [showMoreArtistStats, setShowMoreArtistStats] = useState(false);
  // Chart reorder state
  const [chartOrder, setChartOrder] = useState(settings.chartOrder || {});
  const [sectionOrder, setSectionOrder] = useState(settings.sectionOrder || {});
  const [sectionEditChart, setSectionEditChart] = useState(null); // which chart is in section-edit mode

  const getOrderedSections = (chartId, sections) => {
    const order = sectionOrder[chartId];
    if (!order) return sections;
    return [...sections].sort((a, b) => {
      const ai = order.indexOf(a.id); const bi = order.indexOf(b.id);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
  };

  // SectionReorder: wraps a multi-section chart with touch-first drag-to-reorder UI
  const SectionReorder = ({ chartId, sections }) => {
    const isEditing = sectionEditChart === chartId;
    const ordered = getOrderedSections(chartId, sections);

    const saveOrder = (newSections) => {
      const newOrder = { ...sectionOrder, [chartId]: newSections.map(s => s.id) };
      setSectionOrder(newOrder);
      onUpdateSetting('sectionOrder', newOrder);
    };

    const moveTo = (fromIdx, toPos) => {
      // toPos is 1-based
      const toIdx = toPos - 1;
      if (toIdx === fromIdx) return;
      const arr = [...ordered];
      const [moved] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, moved);
      saveOrder(arr);
    };

    return (
      <div>
        {/* Edit toggle */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
          <button onClick={() => setSectionEditChart(isEditing ? null : chartId)}
            style={{ background: isEditing ? "#a78bfa" : "none", border: `1px solid ${isEditing ? "#a78bfa" : "#1f1f35"}`, borderRadius: 99, padding: "3px 10px", fontSize: 10, cursor: "pointer", fontFamily: "'DM Mono', monospace", color: isEditing ? "#0c0c14" : "#5a5880", fontWeight: isEditing ? 700 : 400 }}>
            {isEditing ? "Done" : "✎ edit"}
          </button>
        </div>

        {isEditing ? (
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
              Set position with the number
            </div>
            {ordered.map((s, i) => (
              <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "11px 14px", marginBottom: 8 }}>
                <select
                  value={i + 1}
                  onChange={e => moveTo(i, parseInt(e.target.value))}
                  style={{
                    background: "#0c0c14", border: "1px solid #a78bfa", borderRadius: 8,
                    color: "#a78bfa", fontFamily: "'DM Mono', monospace", fontSize: 14,
                    fontWeight: 700, padding: "4px 6px", cursor: "pointer", flexShrink: 0,
                    WebkitAppearance: "none", appearance: "none", textAlign: "center", width: 44,
                  }}
                >
                  {ordered.map((_, j) => (
                    <option key={j + 1} value={j + 1}>{j + 1}</option>
                  ))}
                </select>
                <div style={{ fontSize: 13, color: "#c4c2f0", fontFamily: "'DM Sans', sans-serif", fontWeight: 600, flex: 1 }}>{s.label}</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {ordered.map(s => <div key={s.id}>{s.content}</div>)}
          </div>
        )}
      </div>
    );
  };
  const [reorderMode, setReorderMode] = useState(false);
  const longPressTimer = useRef(null);
  const getOrderedCharts = (group) => {
    const order = chartOrder[group.id];
    if (!order) return group.charts;
    return [...group.charts].sort((a, b) => {
      const ai = order.indexOf(a.id); const bi = order.indexOf(b.id);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
  };
  const setChartOpt = (id, val) => setChartOptions(o => ({ ...o, [id]: val }));
  const summaryYear = settings.summaryYear || 'all';
  const [summaryFavOnly, setSummaryFavOnly] = useRememberedState('StatsView.summaryFavOnly',false);
  const [editingFaveOrder, setEditingFaveOrder] = useState(false);
  const summaryFinType = settings.summaryFinType || 'all';
  const showsChartRef = useRef(null);
  const [showsChartDims, setShowsChartDims] = useState({ w: 300, h: 200 });
  useEffect(() => {
    const el = showsChartRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = rect.width || el.offsetWidth;
      // Use the chartAreaRef height (already bounded by flex layout) as h
      const areaEl = chartAreaRef.current;
      const h = areaEl ? Math.max(140, areaEl.getBoundingClientRect().height - 32) : Math.max(140, window.innerHeight * 0.55);
      setShowsChartDims({ w, h });
    };
    // Delay slightly to let layout settle
    const t = setTimeout(measure, 50);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); ro.disconnect(); window.removeEventListener('resize', measure); };
  }, [statsTab, chartGroup]);
  const summaryPast = pastAll.filter(c => (summaryYear === 'all' || c.date.slice(0,4) === summaryYear) && (!summaryFavOnly || c.favorite));

  // Measure available chart height so content never overflows
  const chartAreaRef = useRef(null);
  const [chartHeight, setChartHeight] = useState(400);
  useEffect(() => {
    if (!fillHeight) return;
    const update = () => {
      const el = chartAreaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height > 0) setChartHeight(rect.height);
    };
    update();
    const obs = new ResizeObserver(update);
    if (chartAreaRef.current) obs.observe(chartAreaRef.current);
    window.addEventListener('resize', update);
    return () => { obs.disconnect(); window.removeEventListener('resize', update); };
  }, [fillHeight, statsTab]);

  const hiddenChartGroups = settings.hiddenChartGroups || [];
  const hiddenCharts = settings.hiddenCharts || [];
  const visibleChartGroups = CHART_GROUPS
    .filter(g => !hiddenChartGroups.includes(g.id))
    .map(g => ({ ...g, charts: g.charts.filter(c => !hiddenCharts.includes(c.id)) }))
    .filter(g => g.charts.length > 0);
  const activeGroup = visibleChartGroups.find(g => g.id === chartGroup) || visibleChartGroups[0] || null;
  const activeGroupCharts = activeGroup ? getOrderedCharts(activeGroup) : [];

  // Chart-groups system (Financial/Year-in-pixels) was retired — see CHART_GROUPS above.

  return (
    <div style={{ padding: fillHeight ? "0" : "0 0 100px", flex: fillHeight ? 1 : undefined, display: fillHeight ? "flex" : undefined, flexDirection: fillHeight ? "column" : undefined, minHeight: fillHeight ? 0 : undefined }}>
      {selectedSong && (() => {
        const matchSong = (s, performer) => {
          if (getSongName(s) !== selectedSong.name) return false;
          const cov = getSongCover(s);
          return ((typeof cov === 'string' && cov) || performer || '') === selectedSong.artist;
        };
        const appearances = past.flatMap(c => {
          const result = [];
          const mainMatches = getSongList(c.setlist).filter(s => matchSong(s, c.artist));
          mainMatches.forEach(s => result.push({ concert: c, artist: c.artist, info: [getSongInfo(s),s?.medleyTitle ? `Part of ${s.medleyTitle}` : null,releaseNote(s)].filter(Boolean).join(' · '), cover: getSongCover(s), isSupport: false }));
          Object.entries(c.supportSetlists || {}).forEach(([artistName, songs]) => {
            const matches = getSongList(songs).filter(x => matchSong(x, artistName));
            matches.forEach(s => result.push({ concert: c, artist: artistName, info: [getSongInfo(s),s?.medleyTitle ? `Part of ${s.medleyTitle}` : null,releaseNote(s)].filter(Boolean).join(' · '), cover: getSongCover(s), isSupport: true }));
          });
          // Tag each occurrence with its position among repeats in the same show, so
          // "played twice in one show" is visible (e.g. festival version + acoustic encore).
          const perConcertCount = {};
          result.forEach(r => { perConcertCount[r.concert.id] = (perConcertCount[r.concert.id] || 0) + 1; });
          let seen = {};
          result.forEach(r => {
            seen[r.concert.id] = (seen[r.concert.id] || 0) + 1;
            r.occurrenceIndex = seen[r.concert.id];
            r.occurrenceTotal = perConcertCount[r.concert.id];
          });
          return result;
        }).sort((a, b) => b.concert.date.localeCompare(a.concert.date));
        return (
          <div>
            <div style={{ padding: "16px 20px 14px", borderBottom: "1px solid #1f1f35", display: "flex", alignItems: "center", gap: 12 }}>
              <button onClick={() => setSelectedSong(null)} style={{ background: "none", border: "none", color: "#a78bfa", fontSize: 18, cursor: "pointer", padding: 0, lineHeight: 1 }}>←</button>
              <div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "#e2e0ff", lineHeight: 1 }}>{selectedSong.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>{selectedSong.artist} · {appearances.length}× live</div>
              </div>
            </div>
            <div style={{ padding: "14px 16px" }}>
              {appearances.map(({ concert: c, artist, info, cover, isSupport, occurrenceIndex, occurrenceTotal }, i) => {
                const online = isOnline(c);
                return (
                <button key={`${c.id}-${artist}-${occurrenceIndex}`} onClick={() => onOpen(c)} style={{
                  width: "100%", textAlign: "left", background: "#0e0e1a", border: "1px solid #1f1f35",
                  borderLeft: `3px solid ${online ? ONLINE_COLOR : isSupport ? "#3d3564" : "#a78bfa"}`,
                  borderRadius: 10, padding: "11px 14px", cursor: "pointer", marginBottom: 6, display: "flex", flexDirection: "column", gap: 2
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 13, color: "#e2e0ff", fontWeight: 500 }}>{formatDate(c.date)}</span>
                    <div style={{ display: "flex", gap: 6 }}>
                      {occurrenceTotal > 1 && <span style={{ fontSize: 9, color: "#34d399", fontFamily: "'DM Mono', monospace", padding: "1px 5px", background: "#0a1a12", borderRadius: 99 }}>{occurrenceIndex}/{occurrenceTotal} this show</span>}
                      {isSupport && <span style={{ fontSize: 9, color: "#a78bfa", fontFamily: "'DM Mono', monospace", padding: "1px 5px", background: "#1a1a30", borderRadius: 99 }}>support</span>}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: "#c4c2f0", fontWeight: 600 }}>{artist}{cover ? <span style={{ color: "#fb923c", fontWeight: 400 }}> · cover</span> : null}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{online ? formatOnlineLocation(c) : <>{c.venue}{c.room ? ` · ${c.room}` : ""} · {c.city}</>}</div>
                  {info && <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{info}</div>}
                </button>
              )})}
            </div>
          </div>
        );
      })()}
      {!selectedSong && selectedVenue && (() => {
        const atVenue = concerts.filter(c => c.venue === selectedVenue).sort((a, b) => b.date.localeCompare(a.date));
        const pastAt = atVenue.filter(c => isPast(c.date));
        return (
          <div>
            <div style={{ padding: "16px 20px 14px", borderBottom: "1px solid #1f1f35", display: "flex", alignItems: "center", gap: 12 }}>
              <button onClick={() => setSelectedVenue(null)} style={{ background: "none", border: "none", color: "#a78bfa", fontSize: 18, cursor: "pointer", padding: 0, lineHeight: 1 }}>←</button>
              <div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "#e2e0ff", lineHeight: 1 }}>{selectedVenue}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>{pastAt.length}× visited{atVenue[0]?.city ? ` · ${atVenue[0].city}` : ""}</div>
              </div>
            </div>
            <div style={{ padding: "14px 16px" }}>
              {atVenue.map(c => (
                <button key={c.id} onClick={() => onOpen(c)} style={{
                  width: "100%", textAlign: "left", background: "#0e0e1a", border: "1px solid #1f1f35",
                  borderLeft: `3px solid ${isPast(c.date) ? "#a78bfa" : "#38bdf8"}`,
                  borderRadius: 10, padding: "11px 14px", cursor: "pointer", marginBottom: 6, display: "flex", flexDirection: "column", gap: 2
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 13, color: "#e2e0ff", fontWeight: 500 }}>{formatDate(c.date)}</span>
                    {!isPast(c.date) && <span style={{ fontSize: 9, color: "#38bdf8", fontFamily: "'DM Mono', monospace", padding: "1px 5px", background: "#0e2030", borderRadius: 99 }}>upcoming</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "#c4c2f0", fontWeight: 600 }}>{c.artist}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{c.room ? `${c.room} · ` : ""}{c.rating ? `★ ${c.rating}` : ""}</div>
                </button>
              ))}
            </div>
          </div>
        );
      })()}
      {!selectedSong && !selectedVenue && <>
      {/* Tab switcher */}
      <div style={{ display: "flex", borderBottom: "1px solid #0d1a14", marginBottom: 0, alignItems: "stretch" }}>
        {!hideTabs && [{ id: "summary", label: "Summary" }, { id: "charts", label: "Charts" }, { id: "friends", label: "Friends" }].map(t => (
          <button key={t.id} onClick={() => setStatsTab(t.id)} style={{
            flex: 1, background: "none", border: "none", cursor: "pointer",
            padding: "14px 0 12px", fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 800,
            color: statsTab === t.id ? "#a78bfa" : "#5a5880",
            borderBottom: `2px solid ${statsTab === t.id ? "#a78bfa" : "transparent"}`,
            marginBottom: -1
          }}>{t.label}</button>
        ))}
      </div>

      {/* ── SUMMARY ── */}
      {statsTab === "summary" && (
        <div style={{ padding: "16px 16px 0", flex: fillHeight ? 1 : undefined, overflowY: fillHeight ? "auto" : undefined, minHeight: 0 }}>

          {badges && <BadgesCard badges={badges} onOpen={() => setStatsTab("badges")} />}
          <YearReviewCard concerts={concerts} onOpen={() => setStatsTab("review")} />

          {/* Year scope toggle */}
          {(() => {
            const allDataYears = [...new Set(concerts.filter(c=>!isWish(c) && c.date && c.date !== '9999-12-31').map(c => c.date.slice(0,4)))].sort();
            const curYear = String(new Date().getFullYear());
            const recentYears = [String(Number(curYear) + 1), curYear, String(Number(curYear) - 1)];
            const olderYears = allDataYears.filter(y => !recentYears.includes(y)).reverse();
            const pills = [{ id: 'all', label: 'All' }, ...recentYears.map(y => ({ id: y, label: y }))];
            return (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 10, alignItems: "center" }}>
                {pills.map(({ id, label }) => {
                  const active = summaryYear === id && !summaryFavOnly;
                  return (
                    <button key={id} aria-pressed={active} onClick={() => { if (summaryFavOnly) setSummaryFavOnly(false); onUpdateSetting('summaryYear', id); }} style={{
                      background: active ? "#a78bfa" : "none",
                      border: `1px solid ${active ? "#a78bfa" : "#1f1f35"}`,
                      borderRadius: 99, cursor: "pointer", padding: "3px 8px", flexShrink: 0,
                      fontSize: 11, fontFamily: "'DM Mono', monospace",
                      color: active ? "#0c0c14" : "#4a4870",
                      fontWeight: active ? 700 : 400,
                    }}>{label}</button>
                  );
                })}
                {olderYears.length > 0 && (
                  <select
                    value={olderYears.includes(summaryYear) && !summaryFavOnly ? summaryYear : ''}
                    onChange={e => { if (!e.target.value) return; if (summaryFavOnly) setSummaryFavOnly(false); onUpdateSetting('summaryYear', e.target.value); }}
                    style={{
                      background: olderYears.includes(summaryYear) && !summaryFavOnly ? "#a78bfa" : "#0c0c14",
                      border: `1px solid ${olderYears.includes(summaryYear) && !summaryFavOnly ? "#a78bfa" : "#1f1f35"}`,
                      borderRadius: 99, cursor: "pointer", padding: "3px 8px",
                      fontSize: 11, fontFamily: "'DM Mono', monospace",
                      color: olderYears.includes(summaryYear) && !summaryFavOnly ? "#0c0c14" : "#4a4870",
                      WebkitAppearance: "none", appearance: "none",
                    }}
                  >
                    <option value="">older</option>
                    {olderYears.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                )}
                <button type="button" aria-pressed={summaryFavOnly} aria-label="All-time favorites" title="All-time favorites" onClick={() => { setSummaryFavOnly(f => { if (!f) onUpdateSetting('summaryYear', 'all'); return !f; }); }} style={{
                  background: summaryFavOnly ? "#facc15" : "none",
                  border: `1px solid ${summaryFavOnly ? "#facc15" : "#1f1f35"}`,
                  borderRadius: 99, cursor: "pointer", padding: "3px 8px", flexShrink: 0,
                  fontSize: 11, fontFamily: "'DM Mono', monospace",
                  color: summaryFavOnly ? "#0c0c14" : "#aaa8c7",
                  fontWeight: summaryFavOnly ? 700 : 400,
                }}>ATF</button>
              </div>
            );
          })()}

          {/* Row 1: shows / festivals / countries / avg per year */}
          {!(settings.hiddenSummaryBlocks||[]).includes("stats1") && !summaryFavOnly && (() => {
            const currentYearStr = String(new Date().getFullYear());
            const sp = summaryPast;
            const spShows = sp.filter(c => c.type === 'concert');
            const spFests = sp.filter(c => c.type === 'festival');
            const spCountries = {};
            sp.forEach(c => { const k = (c.country||'').trim(); if (k) spCountries[k] = (spCountries[k]||0)+1; });
            const spYears = [...new Set(sp.map(c => getYear(c.date)))];
            const spAvg = summaryYear === 'all' && spYears.length ? (sp.length / spYears.length).toFixed(1) : null;
            const upcomingAll = summaryFavOnly ? [] : summaryYear === 'all'
              ? concerts.filter(c => !isWish(c) && !isPast(c.date))
              : summaryYear === currentYearStr
              ? concerts.filter(c => !isWish(c) && !isPast(c.date) && c.date.slice(0,4) === currentYearStr)
              : [];
            const upShows = upcomingAll.filter(c => c.type === 'concert').length;
            const upFests = upcomingAll.filter(c => c.type === 'festival').length;
            const upNewCountries = [...new Set(upcomingAll.map(c => (c.country||'').trim()).filter(k => k && !spCountries[k]))].length;
            return (
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${spAvg !== null ? 4 : 3}, 1fr)`, gap: 6, marginBottom: 8 }}>
                {[
                  { label: "shows", value: spShows.length, upcoming: upShows, nav: { view: 'home', filterType: 'concerts' } },
                  { label: "festivals", value: spFests.length, upcoming: upFests, nav: { view: 'home', filterType: 'festivals' } },
                  { label: "countries", value: Object.keys(spCountries).length, upcoming: upNewCountries, nav: { view: 'venues' } },
                  ...(spAvg !== null ? [{ label: "avg / year", value: spAvg, upcoming: 0, nav: null }] : []),
                ].map(b => (
                  <div key={b.label} {...(b.nav ? pressable(() => onNavigate(b.nav)) : {})} style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 8, padding: "6px 4px", textAlign: "center", cursor: b.nav ? "pointer" : "default", position: "relative" }}>
                    {b.upcoming > 0 && <div style={{ position: "absolute", top: 3, right: 4, fontSize: 8, color: "#818cf8", fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>+{b.upcoming}</div>}
                    <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 700, color: "#a78bfa", lineHeight: 1 }}>{b.value}</div>
                    <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 3 }}>{b.label}</div>
                  </div>
                ))}
              </div>
            );
          })()}

          {!summaryFavOnly && summaryYear === 'all' && (() => {
            const yearCounts = yearShowCounts(concerts.filter(c=>!isWish(c)),isPast);
            const years = Object.keys(yearCounts).sort();
            if (!years.length) return null;
            const maxCount = Math.max(...years.map(y => yearCounts[y].past + yearCounts[y].upcoming), 1);
            return (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", marginBottom: 12 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>Shows per year</div>
                <div style={{display:"flex",gap:14,fontSize:11,color:"#9491b8",marginBottom:10}}><span><span style={{color:"#a78bfa"}}>●</span> Attended</span><span><span style={{color:"#514078"}}>●</span> Upcoming</span></div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 70 }}>
                  {years.map(y => (
                    <div key={y} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                      <div style={{ fontSize: 9, color: "#9491b8", fontFamily: "'DM Mono', monospace", marginBottom: 3 }}>{yearCounts[y].past}{yearCounts[y].upcoming ? ` +${yearCounts[y].upcoming}` : ''}</div>
                      <div role="img" aria-label={`${y}: ${yearCounts[y].past} attended, ${yearCounts[y].upcoming} upcoming`} style={{width:'100%',maxWidth:30,borderRadius:'3px 3px 0 0',overflow:'hidden'}}>
                        <div style={{background:'#514078',height:`${yearCounts[y].upcoming/maxCount*44}px`}} />
                        <div style={{background:'#a78bfa',height:`${yearCounts[y].past/maxCount*44}px`}} />
                      </div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>{y}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {!summaryFavOnly && (
            <>

          {/* Spending per month within the selected year — the all-years "cumulative" bar view was removed */}
          {summaryYear !== 'all' && (() => {
            const costOf = c => ticketTotal(c) + (c.merch || []).reduce((s, m) => s + (parseFloat(m.price) || 0), 0);
            const relevant = concerts.filter(c => !isWish(c) && c.date && c.date !== '9999-12-31' && (!summaryFavOnly || c.favorite));
            if (relevant.length === 0) return null;
            const empty = () => ({ concertPast: 0, concertUp: 0, festPast: 0, festUp: 0 });
            const add = (bucket, c) => {
              const key = (c.type === 'festival' ? 'fest' : 'concert') + (isPast(c.date) ? 'Past' : 'Up');
              bucket[key] += costOf(c);
            };
            let buckets, labels, showCounts = null;
            {
              const monthNames = ["J","F","M","A","M","J","J","A","S","O","N","D"];
              const spend = Array.from({ length: 12 }, empty);
              const counts = Array(12).fill(0);
              relevant.filter(c => c.date.slice(0, 4) === summaryYear).forEach(c => { const m = parseInt(c.date.slice(5,7), 10) - 1; add(spend[m], c); counts[m] += 1; });
              labels = monthNames;
              buckets = spend;
              showCounts = counts;
            }
            const totals = buckets.map(b => b.concertPast + b.concertUp + b.festPast + b.festUp);
            const maxSpend = Math.max(...totals, 1);
            const total = totals.reduce((a, b) => a + b, 0);
            if (total === 0) return null;
            const hasFest = buckets.some(b => b.festPast + b.festUp > 0);
            const hasUpcoming = buckets.some(b => b.concertUp + b.festUp > 0);
            return (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>{`Spending & shows per month · ${summaryYear}`}</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    {showCounts && <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 8, height: 8, borderRadius: 2, background: "#38bdf8" }} /><span style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>Shows count</span></div>}
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 8, height: 8, borderRadius: 2, background: "#a78bfa" }} /><span style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>Spending</span></div>
                    {hasFest && <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 8, height: 8, borderRadius: 2, background: "#f472b6" }} /><span style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>Festivals</span></div>}
                    {hasUpcoming && <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 8, height: 8, borderRadius: 2, background: "#a78bfa", opacity: 0.35 }} /><span style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>Upcoming</span></div>}
                  </div>
                </div>
                {showCounts ? (() => {
                  const maxCount = Math.max(...showCounts, 1);
                  const H = 45;
                  return (
                    <div style={{ position: "relative" }}>
                      <div style={{ display: "flex", alignItems: "stretch", gap: 2 }}>
                        {labels.map((label, i) => {
                          const b = buckets[i]; const t = totals[i]; const cnt = showCounts[i];
                          const segs = [
                            ['concertPast', b.concertPast, "#a78bfa", 1], ['festPast', b.festPast, "#f472b6", 1],
                            ['concertUp', b.concertUp, "#a78bfa", 0.35], ['festUp', b.festUp, "#f472b6", 0.35],
                          ];
                          return (
                            <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
                              <div style={{ fontSize: 8, color: cnt > 0 ? "#6b6a8f" : "transparent", fontFamily: "'DM Mono', monospace", marginBottom: 2, lineHeight: 1, whiteSpace: "nowrap" }}>{cnt || ''}</div>
                              <div style={{ width: "100%", height: H, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                                <div style={{ width: "100%", maxWidth: 34, margin: "0 auto", borderRadius: "4px 4px 0 0", background: cnt > 0 ? "#38bdf8" : "#1f1f35", height: `${Math.max(2, (cnt / maxCount) * H)}px` }} />
                              </div>
                              <div style={{ width: "100%", height: 2, background: "#3a3858", zIndex: 1 }} />
                              <div style={{ width: "100%", height: H }}>
                                <div style={{ width: "100%", maxWidth: 34, margin: "0 auto", borderRadius: "0 0 4px 4px", overflow: "hidden", display: "flex", flexDirection: "column", height: `${Math.max(2, (t / maxSpend) * H)}px`, background: t > 0 ? undefined : "#1f1f35" }}>
                                  {segs.map(([key, v, color, op]) => v > 0 && <div key={key} style={{ width: "100%", background: color, opacity: op, height: `${(v / t) * 100}%` }} />)}
                                </div>
                              </div>
                              <div style={{ fontSize: 7, color: t > 0 ? "#6b6a8f" : "transparent", fontFamily: "'DM Mono', monospace", marginTop: 2, lineHeight: 1, whiteSpace: "nowrap" }}>{t > 0 ? `€${t.toFixed(0)}` : ''}</div>
                              <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4, whiteSpace: "nowrap" }}>{label}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })() : (
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 90 }}>
                    {labels.map((label, i) => {
                      const b = buckets[i];
                      const t = totals[i];
                      const segs = [
                        ['concertPast', b.concertPast, "#a78bfa", 1],
                        ['festPast', b.festPast, "#f472b6", 1],
                        ['concertUp', b.concertUp, "#a78bfa", 0.35],
                        ['festUp', b.festUp, "#f472b6", 0.35],
                      ];
                      return (
                        <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                          <div style={{ fontSize: 8, color: t > 0 ? "#6b6a8f" : "transparent", fontFamily: "'DM Mono', monospace", marginBottom: 3, lineHeight: 1 }}>{t > 0 ? `€${t.toFixed(0)}` : '0'}</div>
                          <div style={{ width: "100%", maxWidth: 34, borderRadius: "4px 4px 0 0", overflow: "hidden", display: "flex", flexDirection: "column-reverse", height: `${Math.max(3, (t / maxSpend) * 60)}px`, background: t > 0 ? undefined : "#1f1f35" }}>
                            {segs.map(([key, v, color, op]) => v > 0 && (
                              <div key={key} style={{ width: "100%", background: color, opacity: op, height: `${(v / t) * 100}%` }} />
                            ))}
                          </div>
                          <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>{label}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Donut cards — stacked full width */}
          {!(settings.hiddenSummaryBlocks||[]).includes("pies") && (() => {
            const gCount = {};
            summaryPast.forEach(c => { getGenres(c).forEach(g => { gCount[g] = (gCount[g] || 0) + 1; }); });
            const topGenres = Object.entries(gCount).sort((a,b) => b[1] - a[1]);
            const vsCount = {};
            summaryPast.forEach(c => { const sz = c.type === "festival" ? "Festival" : c.venueSize; if (sz) vsCount[sz] = (vsCount[sz] || 0) + 1; });
            const venueEntries = Object.entries(vsCount).sort((a,b) => b[1] - a[1]);
            const titleStyle = { fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 };
            const placeholderStyle = { color: "#2e2e4a", fontSize: 11, fontFamily: "'DM Mono', monospace", textAlign: "center", padding: "20px 0" };
            const legendItem = (color, name) => (
              <div key={name} style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                <div style={{ width: 6, height: 6, borderRadius: 1, background: color, flexShrink: 0 }} />
                <span style={{ fontSize: 9, color: "#c4c2f0", fontFamily: "'DM Sans', sans-serif", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
              </div>
            );
            return (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, marginBottom: 12, display: "flex", overflow: "hidden" }}>
                {/* Genre */}
                <div style={{ flex: 1, padding: "10px 8px", borderRight: "1px solid #1f1f35" }}>
                  {topGenres.length === 0 ? (
                    <div style={placeholderStyle}>add genres to shows</div>
                  ) : (
                    <>
                      <div style={{ display: "flex", justifyContent: "center" }}>
                        <Donut size={78} showLabels labelPad={0.06} centerText="Genres" segments={[
                          ...topGenres.slice(0,3).map(([g,n],i) => ({ value: n, color: GENRE_COLORS[i] })),
                          ...(topGenres.length > 3 ? [{ value: topGenres.slice(3).reduce((s,[,n])=>s+n,0), color: 'var(--text-muted)' }] : [])
                        ]} />
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 8, rowGap: 3, marginTop: 5 }}>
                        {[...topGenres.slice(0,3), ...(topGenres.length > 3 ? [["Others"]] : [])].map(([name], i) => (
                          <div key={name} style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
                            <div style={{ width: 5, height: 5, borderRadius: 1, background: i < 3 ? GENRE_COLORS[i] : "#4a4870", flexShrink: 0 }} />
                            <span style={{ fontSize: 8, color: name === "Others" ? "#4a4870" : "#c4c2f0", whiteSpace: "nowrap" }}>{name}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Venue size */}
                <div style={{ flex: 1, padding: "10px 8px" }}>
                  {venueEntries.length === 0 ? (
                    <div style={placeholderStyle}>set venue size on shows</div>
                  ) : (
                    <>
                      <div style={{ display: "flex", justifyContent: "center" }}>
                        <Donut size={78} showLabels labelPad={0.06} centerText={["VENUE", "SIZE"]} segments={[
                          ...venueEntries.slice(0,3).map(([name,n],i) => ({ value: n, color: VENUE_COLORS[i] })),
                          ...(venueEntries.length > 3 ? [{ value: venueEntries.slice(3).reduce((s,[,n])=>s+n,0), color: 'var(--text-muted)' }] : [])
                        ]} />
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 8, rowGap: 3, marginTop: 5 }}>
                        {[...venueEntries.slice(0,3), ...(venueEntries.length > 3 ? [["Others"]] : [])].map(([name], i) => (
                          <div key={name} style={{ display: "flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
                            <div style={{ width: 5, height: 5, borderRadius: 1, background: i < 3 ? VENUE_COLORS[i] : "#4a4870", flexShrink: 0 }} />
                            <span style={{ fontSize: 8, color: name === "Others" ? "#4a4870" : "#c4c2f0", whiteSpace: "nowrap" }}>{name}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

            </>
          )}

          {/* All-time faves view — replaces the charts above when ATF is on */}
          {summaryFavOnly && (() => {
            const order = settings.favoriteOrder || [];
            const rawFaves = concerts.filter(c => c.favorite && !isWish(c));
            const faves = [...rawFaves].sort((a, b) => {
              const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
              if (ia === -1 && ib === -1) return a.date.localeCompare(b.date);
              if (ia === -1) return 1;
              if (ib === -1) return -1;
              return ia - ib;
            });
            if (faves.length === 0) return (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "24px 14px", marginBottom: 12, textAlign: "center" }}>
                <div style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace" }}>No all-time faves marked yet — star up to 5 shows from their Edit page</div>
              </div>
            );
            const moveFave = (idx, dir) => {
              const newFaves = [...faves];
              const swapIdx = idx + dir;
              if (swapIdx < 0 || swapIdx >= newFaves.length) return;
              [newFaves[idx], newFaves[swapIdx]] = [newFaves[swapIdx], newFaves[idx]];
              onUpdateSetting('favoriteOrder', newFaves.map(c => c.id));
            };
            const gCount = {};
            faves.forEach(c => getGenres(c).forEach(g => { gCount[g] = (gCount[g] || 0) + 1; }));
            const topGenre = Object.entries(gCount).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
            const criedCount = faves.filter(c => (c.tags || []).includes('Cried')).length;
            return (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ fontSize: 10, color: "#facc15", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.08em" }}>★ Your all-time faves</div>
                  <button onClick={() => setEditingFaveOrder(v => !v)} aria-label="Reorder favorite shows" aria-pressed={editingFaveOrder} title="Reorder favorite shows" style={{ background: "none", border: "none", color: editingFaveOrder ? "#facc15" : "#4a4870", cursor: "pointer", fontSize: 13, padding: 0 }}>✎</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${criedCount > 0 ? 3 : 2}, 1fr)`, gap: 6, marginBottom: 12 }}>
                  <div style={{ background: "#0c0c14", borderRadius: 8, padding: "8px 4px", textAlign: "center" }}><div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#facc15" }}>{faves.length}</div><div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>shows</div></div>
                  <div style={{ background: "#0c0c14", borderRadius: 8, padding: "8px 4px", textAlign: "center" }}><div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#facc15" }}>{topGenre}</div><div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>top genre</div></div>
                  {criedCount > 0 && <div style={{ background: "#0c0c14", borderRadius: 8, padding: "8px 4px", textAlign: "center" }}><div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#facc15" }}>💧{criedCount}</div><div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>cried</div></div>}
                </div>
                <FavoritesTimeline shows={faves} />
                {faves.map((c, i) => (
                  <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, borderTop: i > 0 ? "1px solid #1a1a2e" : "none", padding: "8px 0" }}>
                    <button onClick={() => !editingFaveOrder && onOpen(c)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", padding: 0, cursor: editingFaveOrder ? "default" : "pointer", textAlign: "left" }}>
                      {c.photo && <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: 36, height: 36, borderRadius: 8, flexShrink: 0 }} />}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5, overflow: "hidden" }}>
                          <span style={{ color: "#e2e0ff", fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.artist}</span>
                          {(settings.ultGroups || []).includes(c.artist) && <span title="Ult group" style={{ color: "#3a6ea5", fontSize: 11, flexShrink: 0 }}>◆</span>}
                        </div>
                        <div style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: "'DM Mono', monospace" }}>{formatDate(c.date)}</div>
                      </div>
                    </button>
                    {editingFaveOrder && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 2, flexShrink: 0 }}>
                        <button onClick={() => moveFave(i, -1)} aria-label={'Move ' + c.artist + ' up'} disabled={i === 0} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 6, color: i === 0 ? "#2e2e4a" : "#facc15", fontSize: 10, padding: "2px 8px", cursor: i === 0 ? "default" : "pointer", lineHeight: 1.4 }}>▲</button>
                        <button onClick={() => moveFave(i, 1)} aria-label={'Move ' + c.artist + ' down'} disabled={i === faves.length - 1} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 6, color: i === faves.length - 1 ? "#2e2e4a" : "#facc15", fontSize: 10, padding: "2px 8px", cursor: i === faves.length - 1 ? "default" : "pointer", lineHeight: 1.4 }}>▼</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}

          {summaryFavOnly && (() => {
            const festCounts = {};
            concerts.filter(c => c.type === 'festival' && isPast(c.date)).forEach(c => { festCounts[c.artist] = (festCounts[c.artist] || 0) + 1; });
            const repeats = Object.entries(festCounts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
            if (repeats.length === 0) return null;
            return (
              <div style={{ background: "#0e0e17", border: "1px solid #1a1a2e", borderRadius: 10, padding: "10px 12px", marginBottom: 12 }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Festivals you keep going back to</div>
                {repeats.map(([name, count]) => (
                  <div key={name} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#8b89ab", padding: "2px 0" }}>
                    <span>{name}</span>
                    <span style={{ fontFamily: "'DM Mono', monospace" }}>{count}×</span>
                  </div>
                ))}
              </div>
            );
          })()}


          {/* Countdown — three for All, one for this year, hidden for other years */}
          {!(settings.hiddenSummaryBlocks||[]).includes("upnext") && !summaryFavOnly && (summaryYear === 'all' || summaryYear === String(new Date().getFullYear())) && (() => {
            const upcoming = concerts
              .filter(c => !isWish(c) && !isPast(c.date) && c.date && c.date !== '9999-12-31')
              .sort((a,b) => a.date.localeCompare(b.date))
              .slice(0, summaryYear === 'all' ? 3 : 1);
            if (upcoming.length === 0) return null;
            const todayMs = new Date().setHours(0,0,0,0);
            return (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "10px 12px" }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>Up next</div>
                {upcoming.map((c, i) => {
                  const days = Math.ceil((new Date(c.date).setHours(0,0,0,0) - todayMs) / 86400000);
                  return (
                    <button key={c.id} onClick={() => onOpen(c)} style={{
                      display: "flex", alignItems: "center", gap: 8, width: "100%", textAlign: "left",
                      background: "none", border: "none", cursor: "pointer",
                      paddingBottom: i < upcoming.length - 1 ? 6 : 0,
                      marginBottom: i < upcoming.length - 1 ? 6 : 0,
                      borderBottom: i < upcoming.length - 1 ? "1px solid #1a1a2e" : "none"
                    }}>
                      <div style={{
                        background: days <= 7 ? "#2a1a3a" : "#17172a",
                        border: `1px solid ${days <= 7 ? "#a78bfa" : "#2e2e4a"}`,
                        borderRadius: 6, padding: "3px 6px", textAlign: "center", flexShrink: 0, minWidth: 36
                      }}>
                        <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 800, color: days <= 7 ? "#a78bfa" : "#c4c2f0", lineHeight: 1 }}>{days}</div>
                        <div style={{ fontSize: 7, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase" }}>days</div>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#e2e0ff", fontFamily: "'DM Sans', sans-serif", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.artist}</div>
                        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif" }}>{isOnline(c) ? formatOnlineLocation(c) : `${c.venue} · ${c.city}`}</div>
                        {days <= 1 && <div style={{ marginTop: 3 }}><CountdownChip concert={c} align="left" /></div>}
                      </div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>
                        {new Date(c.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })()}


        </div>
      )}
      {statsTab === "badges" && badges && <BadgesView badges={badges} onBack={() => setStatsTab("summary")} />}
      {statsTab === "review" && <YearReview concerts={concerts} settings={settings} onBack={() => setStatsTab("summary")} onNotify={onNotify} />}
      {statsTab === "friends" && <FriendsView concerts={concerts} onOpen={onOpen} settings={settings} onUpdateSetting={onUpdateSetting} onSaveConcertQuiet={onSaveConcertQuiet} onNotify={onNotify} onBackToSummary={() => setStatsTab("summary")} initialSelectedFriend={initialSelectedFriend} onInitialFriendConsumed={onInitialFriendConsumed} onRememberFriend={onRememberFriend} />}
      </>}
    </div>
  );
}

// The Friends page, reachable as a sub-tab of Stats. Two levels: a searchable,
// sortable list of everyone who appears in any show's `friends` array, and a
// per-friend page with Overview / History / Photos tabs.
// * Friends are not entities — there is no friends table. A friend exists purely
// * because their name string appears on at least one concert. Everything else
// * (nickname, contact, note) is keyed by that name in settings.friendProfiles,
// * which is why renaming has to be done as an explicit merge (see mergeTarget).
// * onSaveConcertQuiet is the raw save, not ConcertTracker's handleSave wrapper —
// * the merge writes one show at a time, and handleSave toasts and opens the concert
// * detail on every call, which would fire once per show mid-merge.
function FriendsView({ concerts, onOpen, settings = {}, onUpdateSetting, onSaveConcertQuiet = () => {}, onNotify = () => {}, onBackToSummary = () => {}, initialSelectedFriend = null, onInitialFriendConsumed = () => {}, onRememberFriend = () => {} }) {
  const [selectedFriend, setSelectedFriend] = useRememberedState('FriendsView.selectedFriend',initialSelectedFriend?.name || null);
  const [friendScope, setFriendScope] = useRememberedState('FriendsView.friendScope',initialSelectedFriend?.names || null);
  const [search, setSearch] = useRememberedState('FriendsView.search','');
  const [sortBy, setSortBy] = useRememberedState('FriendsView.sortBy','most-shows');
  const [sortDir, setSortDir] = useRememberedState('FriendsView.sortDir','desc');
  const [compact, setCompact] = useState(!!settings.friendsCompactView);
  useEffect(() => { setCompact(!!settings.friendsCompactView); }, [settings.friendsCompactView]);
  // * Photo size inside a friend's shared history. Saved like friendsCompactView
  // * so it's one preference across every friend, not per-page state.
  const [timelineCompact, setTimelineCompact] = useState(!!settings.friendTimelineCompact);
  useEffect(() => { setTimelineCompact(!!settings.friendTimelineCompact); }, [settings.friendTimelineCompact]);
  // * Defaults to oldest-first: this page is a history, and a history reads forward.
  // * The rest of the app is newest-first, so the toggle is there for anyone who
  // * wants it to match.
  const [newestFirst, setNewestFirst] = useState(!!settings.friendTimelineNewestFirst);
  useEffect(() => { setNewestFirst(!!settings.friendTimelineNewestFirst); }, [settings.friendTimelineNewestFirst]);
  const [showSortPanel, setShowSortPanel] = useState(false);
  const [showFriendFilters, setShowFriendFilters] = useState(false);
  const [filterMinTogether, setFilterMinTogether] = useRememberedState('FriendsView.filterMinTogether',0);
  const [filterHasUpcoming, setFilterHasUpcoming] = useRememberedState('FriendsView.filterHasUpcoming',false);
  const [showAddFriendForm, setShowAddFriendForm] = useState(false);
  const [addFriendInput, setAddFriendInput] = useState('');
  const [editingProfile, setEditingProfile] = useState(null); // { name, nickname, contact, note }
  const [filterType, setFilterType] = useRememberedState('FriendsView.filterType','all');
  // * Narrows the shared-history spine. Deliberately not persisted — a filter you
  // * forgot you left on would silently hide history the next time you open someone.
  const [historyFilter, setHistoryFilter] = useRememberedState('FriendsView.historyFilter','all');
  const [historySearch, setHistorySearch] = useRememberedState('FriendsView.historySearch','');
  const [historySortOpen, setHistorySortOpen] = useState(false);
  const [historyFiltersOpen, setHistoryFiltersOpen] = useState(false);
  const [photosOnlyTagged, setPhotosOnlyTagged] = useRememberedState('FriendsView.photosOnlyTagged',false);
  const [taggingPhotos, setTaggingPhotos] = useState(false);

  // * Adds or removes one friend from one show's photo tags. Saved immediately and
  // * quietly — tagging is a run of taps, not something you'd want to confirm each time.
  const togglePhotoTag = async (concert, name) => {
    const current = Array.isArray(concert.photoTags) ? concert.photoTags : [];
    const next = current.includes(name) ? current.filter(n => n !== name) : [...current, name];
    const result = await onSaveConcertQuiet({ ...concert, photoTags: next });
    if (result?.error) onNotify('Could not save the tag', 'error');
  };
  const [mergeTarget, setMergeTarget] = useState(null); // '' once open, then the chosen name
  const [merging, setMerging] = useState(false);
  const [showHistoryShare, setShowHistoryShare] = useState(false);
  const historyShareRef = useRef(null);
  const [shareTab, setShareTab] = useState('shows');
  const [shareYear, setShareYear] = useState(null);
  // * null means "the default most-recent 22"; an array means you've chosen.
  const [sharePicked, setSharePicked] = useState(null);
  const [sharePicking, setSharePicking] = useState(false);
  const [friendTab, setFriendTab] = useRememberedState('FriendsView.friendTab',initialSelectedFriend?.tab || 'overview');
  const [yearMetric, setYearMetric] = useState('shows');

  // * Opening a show unmounts this whole view (ConcertTracker early-returns the
  // * concert detail), which used to drop you back on the friends list when you
  // * closed it. The parent holds onto who was open and hands it back here —
  // * the same pattern Artists and Venues already use.
  const openShow = (c) => { onRememberFriend(selectedFriend, friendTab); onOpen && onOpen(c); };
  useEffect(() => {
    if (!initialSelectedFriend) return;
    setSelectedFriend(initialSelectedFriend.name || null);
    if(initialSelectedFriend.names)setFriendScope(initialSelectedFriend.names);
    else if(initialSelectedFriend.name!==selectedFriend)setFriendScope(null);
    setFriendTab(initialSelectedFriend.tab || 'overview');
    onInitialFriendConsumed();
  }, [initialSelectedFriend]); // eslint-disable-line react-hooks/exhaustive-deps

  // * Per-friend state resets when you move between friends — but not on mount,
  // * or it would clobber the tab restored from initialSelectedFriend above.
  useChangedValue(() => {
    setHistoryFilter('all'); setHistorySearch(''); setHistorySortOpen(false); setHistoryFiltersOpen(false);
    setPhotosOnlyTagged(false); setTaggingPhotos(false);
    setShareTab('shows'); setShareYear(null); setSharePicked(null); setSharePicking(false);
    setMergeTarget(null); setShowHistoryShare(false); setFriendTab('overview'); setYearMetric('shows');
  }, selectedFriend);

  const friendProfiles = settings.friendProfiles || {};
  const getProfile = name => friendProfiles[name] || {};
  const saveProfile = (name, profile) => {
    const updated = { ...friendProfiles, [name]: { ...getProfile(name), ...profile } };
    onUpdateSetting?.('friendProfiles', updated);
  };
  const displayName = name => getProfile(name).nickname || name;

  // ! Must exclude wishlist entries, not just future dates. A want-to-go show whose
  // ! sale date has passed is still `isPast`, and counting it here inflated show
  // ! totals, first/last together, the year bars and the spend figures.
  const past = concerts.filter(c => !isWish(c) && isPast(c.date));
  const knownFriends = (settings.knownFriends || []).filter(n => n && n.trim());
  const allFriends = [...new Set([...past.flatMap(c => getFriends(c)), ...knownFriends])].sort();

  const solo = past.filter(c => getFriends(c).length === 0);
  const withFriends = past.filter(c => getFriends(c).length > 0);
  const groupSizeDist = {};
  past.forEach(c => {
    const n = getFriends(c).length;
    const key = n >= 6 ? '6+' : String(n);
    groupSizeDist[key] = (groupSizeDist[key] || 0) + 1;
  });

  const friendEntries = allFriends.map(name => {
    const shows = past.filter(c => getFriends(c).includes(name));
    const sortedShows = [...shows].sort((a, b) => a.date.localeCompare(b.date));
    const firstShow = sortedShows[0] || null;
    const lastShow = sortedShows[sortedShows.length - 1] || null;
    const upcoming = concerts.filter(c => !isPast(c.date) && getFriends(c).includes(name));
    const genreCount = {};
    shows.forEach(c => { getGenres(c).forEach(g => { genreCount[g] = (genreCount[g] || 0) + 1; }); });
    const topGenres = Object.entries(genreCount).sort((a, b) => b[1] - a[1]);
    const artistCount = {};
    shows.forEach(c => { artistCount[c.artist] = (artistCount[c.artist] || 0) + 1; });
    const topArtists = Object.entries(artistCount).sort((a, b) => b[1] - a[1]);
    const concertCount = shows.filter(c => c.type === 'concert').length;
    const festivalCount = shows.filter(c => c.type === 'festival').length;
    const byYear = {};
    shows.forEach(c => { const y = c.date.slice(0, 4); byYear[y] = (byYear[y] || 0) + 1; });
    return { name, shows, sortedShows, firstShow, lastShow, upcoming, topGenres, topArtists, concertCount, festivalCount, byYear };
  });

  // * Shared x-axis for the crew ribbon and every per-friend bar row, so a bar in
  // * one row sits under the same year as the bar above it. Capped at the most
  // * recent 8 years — beyond that the bars get too thin to read on a phone.
  const yearAxis = (() => {
    const years = withFriends.map(c => +c.date.slice(0, 4)).filter(Boolean);
    if (years.length === 0) return [];
    const max = Math.max(...years);
    const start = Math.max(Math.min(...years), max - 7);
    return Array.from({ length: max - start + 1 }, (_, i) => String(start + i));
  })();

  // * Folds one name into another everywhere it appears: on each affected show, and
  // * across every settings map keyed by friend name. The surviving name's own
  // * profile wins on conflict — merging shouldn't quietly overwrite it.
  const mergeFriendInto = async (from, into) => {
    if (!from || !into || from === into) return;
    setMerging(true);
    try {
      const affected = concerts.filter(c => getFriends(c).includes(from));
      for (const c of affected) {
        const next = [...new Set(getFriends(c).map(n => (n === from ? into : n)))];
        const result = await onSaveConcertQuiet({ ...c, friends: next });
        if (result?.error) throw result.error;
      }

      const profiles = { ...(settings.friendProfiles || {}) };
      if (profiles[from]) {
        profiles[into] = { ...profiles[from], ...(profiles[into] || {}) };
        delete profiles[from];
        onUpdateSetting?.('friendProfiles', profiles);
      }

      const known = settings.knownFriends || [];
      if (known.includes(from)) {
        onUpdateSetting?.('knownFriends', known.filter(n => n !== from));
      }

      const groups = settings.friendGroups || [];
      if (groups.some(g => (g.friends || []).includes(from))) {
        onUpdateSetting?.('friendGroups', groups.map(g => ({
          ...g,
          friends: [...new Set((g.friends || []).map(n => (n === from ? into : n)))],
        })));
      }

      setMergeTarget(null);
      setEditingProfile(null);
      setSelectedFriend(into);
      onNotify(`Merged ${from} into ${into}`);
    } catch (err) {
      onNotify(err?.message || 'Could not merge — some shows may have been updated', 'error');
    } finally {
      setMerging(false);
    }
  };

  // * One friend's shows mapped onto yearAxis, scaled against their own busiest
  // * year — the shape of their attendance, not their volume next to anyone else.
  const YearBars = ({ byYear, height = 18, barWidth = 4 }) => {
    if (yearAxis.length < 2) return null;
    const counts = yearAxis.map(y => byYear[y] || 0);
    const peak = Math.max(1, ...counts);
    const summary = yearAxis.map((year, index) => year + ': ' + counts[index]).join(', ');
    return (
      <div role="img" aria-label={'Shows together by year. ' + summary} style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height, flexShrink: 0 }}>
        {counts.map((n, i) => (
          <div key={yearAxis[i]} style={{
            width: barWidth,
            height: n === 0 ? 3 : Math.max(4, Math.round((n / peak) * height)),
            borderRadius: 1,
            background: n === 0 ? '#23223c' : 'var(--accent)',
          }} />
        ))}
      </div>
    );
  };

  const activeFriendFilterCount = [filterMinTogether > 0, filterHasUpcoming].filter(Boolean).length;
  const filtered = friendEntries
    .filter(f => !friendScope || friendScope.includes(f.name))
    .filter(f => !search || f.name.toLowerCase().includes(search.toLowerCase()))
    .filter(f => filterType === 'all' || (filterType === 'concerts' ? f.concertCount > 0 : f.festivalCount > 0))
    .filter(f => filterMinTogether === 0 || f.shows.length >= filterMinTogether)
    .filter(f => !filterHasUpcoming || f.upcoming.length > 0)
    .sort((a, b) => {
      const dir = sortDir === 'asc' ? -1 : 1;
      if (sortBy === 'most-shows') return dir * (b.shows.length - a.shows.length);
      if (sortBy === 'alpha') return -dir * a.name.localeCompare(b.name);
      if (sortBy === 'recent') return dir * ((b.lastShow?.date || '').localeCompare(a.lastShow?.date || ''));
      return 0;
    });

  // * The podium only makes sense when the list is showing everyone in the default
  // * order — under a search, a filter or another sort, "top 3" would be the top 3
  // * of something the podium never explains. It also needs a real gap to be worth
  // * the space, so it stays hidden until someone has been to 2+ shows with you.
  const podiumEligible = !friendScope && !search && activeFriendFilterCount === 0 && filterType === 'all'
    && sortBy === 'most-shows' && sortDir === 'desc'
    && filtered.length >= 4 && (filtered[0]?.shows.length || 0) >= 2;
  const podium = podiumEligible ? filtered.slice(0, 3) : [];
  const listed = podiumEligible ? filtered.slice(3) : filtered;

  useBackButton(() => setSelectedFriend(null), selectedFriend !== null);
  useBackButton(onBackToSummary, selectedFriend === null);

  const [displayFriend, friendExiting] = useExitingValue(selectedFriend);
  if (displayFriend) {
    const selectedFriend = displayFriend;
    const f = friendEntries.find(fd => fd.name === selectedFriend);
    if (!f) return null;
    const profile = getProfile(f.name);
    const yearSpan = f.firstShow && f.lastShow && f.firstShow.date.slice(0,4) !== f.lastShow.date.slice(0,4)
      ? `${f.firstShow.date.slice(0,4)} – ${f.lastShow.date.slice(0,4)}`
      : f.firstShow ? f.firstShow.date.slice(0,4) : '';
    const sectionLabel = { fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 };
    // * Overview is unboxed: sections are separated by a hairline and space rather
    // * than each sitting in its own bordered card. `card` is kept only for the few
    // * places that genuinely are objects (the share receipt, the edit sheet).
    const card = { background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", marginBottom: 12 };
    const section = { padding: "0 16px" };
    const hair = <div style={{ height: 1, background: "#1f1f35", margin: "16px 16px" }} />;
    const labelBtn = { display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)', cursor: "pointer", padding: "5px 9px", flexShrink: 0, fontSize: 10.5, fontFamily: "'DM Mono', monospace", lineHeight: 1 };
    // * Every control on this page is a labelled chip — no bare icons, and nothing
    // * important hidden behind one. Active state is colour plus weight.
    const chip = (active) => ({
      border: `1px solid ${active ? "var(--accent)" : "#1f1f35"}`,
      background: active ? "var(--accent)" : "none",
      color: active ? "#0c0c14" : "#6b6a8f",
      fontWeight: active ? 700 : 400,
      borderRadius: 99, padding: "4px 11px", cursor: "pointer",
      fontSize: 11, fontFamily: "'DM Mono', monospace", whiteSpace: "nowrap", flexShrink: 0,
    });

    const ratedShows = f.shows.filter(c => c.rating);
    const avgRating = ratedShows.length ? (ratedShows.reduce((a, c) => a + c.rating, 0) / ratedShows.length).toFixed(1) : null;
    const distinctVenues = new Set(f.shows.map(c => c.venue).filter(Boolean)).size;
    const distinctCountries = new Set(f.shows.map(c => c.country).filter(Boolean)).size;
    const duoCount = f.shows.filter(c => getFriends(c).filter(n => n !== f.name).length === 0).length;

    // * This friend's own year range, unlike the list's shared axis — here there's
    // * no neighbouring row to line up with, so empty leading years are just noise.
    const friendYears = (() => {
      const ys = f.shows.map(c => +c.date.slice(0, 4)).filter(Boolean);
      if (ys.length === 0) return [];
      const min = Math.min(...ys), max = Math.max(...ys);
      return Array.from({ length: max - min + 1 }, (_, i) => String(min + i));
    })();


    // * Every song on a show you were both at is a song you both heard live.
    // * Counts the headliner's setlist and every support act's, deduped by name.
    const songPlays = {};
    f.shows.forEach(c => {
      const all = [...getSongList(c.setlist), ...Object.values(c.supportSetlists || {}).flatMap(getSongList)];
      all.forEach(s => {
        const n = getSongName(s);
        if (n) songPlays[n] = (songPlays[n] || 0) + 1;
      });
    });
    const songNames = Object.keys(songPlays);
    const songsRepeated = songNames.filter(n => songPlays[n] > 1).length;

    // * "Where you stood" already exists as ticketType (GA / seated / …).
    const standCounts = {};
    f.shows.forEach(c => { if (c.ticketType) standCounts[c.ticketType] = (standCounts[c.ticketType] || 0) + 1; });
    const topStand = Object.entries(standCounts).sort((a, b) => b[1] - a[1])[0];

    // * Also used by the share receipts, so computed once up here rather than inside
    // * the Details card where they started out.
    const topArtistShare = (() => {
      const n = {}; f.shows.forEach(c => { if (c.type !== 'festival') n[c.artist] = (n[c.artist] || 0) + 1; });
      const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      return top && top[1] > 1 ? top : null;
    })();
    const topVenueShare = (() => {
      const n = {}; f.shows.forEach(c => { if (c.venue) n[c.venue] = (n[c.venue] || 0) + 1; });
      const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      return top && top[1] > 1 ? top : null;
    })();

    const bestRated = f.shows.filter(c => c.rating).sort((a, b) => b.rating - a.rating)[0] || null;
    const favouriteShow = f.shows.find(c => c.favorite) || null;
    const criedShow = f.shows.find(c => c.criedSong) || null;

    // * Two honest numbers rather than one invented score: how much of your gig
    // * life they were actually at, and how much of your taste you share.
    const yourGenres = new Set(past.flatMap(c => getGenres(c)));
    const sharedGenres = new Set(f.shows.flatMap(c => getGenres(c)).filter(g => yourGenres.has(g)));
    const shareOfShows = past.length > 0 ? Math.round((f.shows.length / past.length) * 100) : 0;

    const friendMapPoints = (() => {
      const byVenue = {};
      f.shows.forEach(c => {
        if (!c.venue || c.attendanceMode === 'online') return;
        const info = (settings.venueInfo || {})[c.venue] || {};
        if (!validCoordinates(info.lat,info.lng)) return;
        if (!byVenue[c.venue]) byVenue[c.venue] = { name: c.venue, lat: info.lat, lng: info.lng, pastCount: 0, upcomingCount: 0, shape: c.type === 'festival' ? 'diamond' : 'pin' };
        byVenue[c.venue].pastCount += 1;
      });
      return Object.values(byVenue);
    })();

    return (
      <div className={friendExiting ? "slide-out-detail" : "slide-in-detail"} key={selectedFriend} style={{ padding: "0 0 100px" }}>
        {/* Edit profile modal */}
        {editingProfile && (
          <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "#000000cc", display: "flex", alignItems: "flex-end" }}>
            <div style={{ width: "100%", background: "#13131f", borderRadius: "16px 16px 0 0", padding: "20px 20px 40px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: "#e2e0ff" }}>Edit profile</div>
                <button onClick={() => setEditingProfile(null)} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1 }}>×</button>
              </div>
              {[
                { key: "nickname", label: "Nickname", placeholder: "e.g. Soph, DJ Max…" },
                { key: "contact", label: "Contact", placeholder: "Phone, email, @handle…" },
                { key: "note", label: "Note", placeholder: "Met at Lowlands, college friend…" },
              ].map(({ key, label, placeholder }) => (
                <div key={key} style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>{label}</div>
                  <input
                    value={editingProfile[key] || ""}
                    onChange={e => setEditingProfile(p => ({ ...p, [key]: e.target.value }))}
                    placeholder={placeholder}
                    style={{ width: "100%", boxSizing: "border-box", background: "#0c0c14", border: "1px solid #2e2e50", borderRadius: 8, color: "#c4c2f0", padding: "9px 12px", fontFamily: "'DM Sans', sans-serif", fontSize: 13 }}
                  />
                </div>
              ))}
              <button onClick={() => {
                saveProfile(f.name, editingProfile);
                setEditingProfile(null);
              }} style={{ width: "100%", background: "#a78bfa", border: "none", borderRadius: 10, color: "#0c0c14", fontSize: 14, fontWeight: 700, padding: "12px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}>Save</button>

              {/* Merge — the only cleanup tool in a list that's otherwise free text.
                  "Sophie" and "Soph" are two friends today, each holding half a history. */}
              {(() => {
                const others = allFriends.filter(n => n !== f.name);
                if (others.length === 0) return null;
                if (mergeTarget === null) {
                  return (
                    <button onClick={() => setMergeTarget('')} style={{ width: "100%", background: "none", border: "none", color: 'var(--text-muted)', fontSize: 11, padding: "14px 0 0", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>
                      Same person as someone else? Merge →
                    </button>
                  );
                }
                const target = mergeTarget;
                const affectedCount = target ? concerts.filter(c => getFriends(c).includes(f.name)).length : 0;
                const targetTotal = target ? (friendEntries.find(e => e.name === target)?.shows.length || 0) : 0;
                return (
                  <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid #1f1f35" }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>
                      Merge "{displayName(f.name)}" into
                    </div>
                    <select
                      value={target}
                      onChange={e => setMergeTarget(e.target.value)}
                      style={{ width: "100%", boxSizing: "border-box", background: "#0c0c14", border: "1px solid #2e2e50", borderRadius: 8, color: "#c4c2f0", padding: "9px 12px", fontFamily: "'DM Sans', sans-serif", fontSize: 13, marginBottom: 11 }}
                    >
                      <option value="">Choose a friend…</option>
                      {others.map(n => (
                        <option key={n} value={n}>{displayName(n)}{displayName(n) !== n ? ` (${n})` : ''}</option>
                      ))}
                    </select>
                    {target && (
                      <div style={{ background: "#241a1a", border: "1px solid #4a2828", borderRadius: 8, padding: "9px 11px", fontSize: 11, color: "#f0a0a0", marginBottom: 11, lineHeight: 1.45 }}>
                        {affectedCount} show{affectedCount !== 1 ? 's' : ''} tagged "{f.name}" will be re-tagged "{target}", who'll then have {targetTotal + affectedCount}. Notes and nicknames on "{f.name}" are kept only where "{target}" has none. This can't be undone.
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => setMergeTarget(null)} disabled={merging} style={{ flex: 1, background: "none", border: "1px solid #2e2e50", borderRadius: 10, color: 'var(--text-muted)', fontSize: 12, padding: "11px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>Cancel</button>
                      <button
                        onClick={() => mergeFriendInto(f.name, target)}
                        disabled={!target || merging}
                        style={{ flex: 2, background: target && !merging ? "#b91c1c" : "#2a1a1a", border: "none", borderRadius: 10, color: target && !merging ? "#fff" : "#6b6a8f", fontSize: 13, fontWeight: 700, padding: "11px", cursor: target && !merging ? "pointer" : "default", fontFamily: "'DM Sans', sans-serif" }}
                      >
                        {merging ? "Merging…" : target ? `Merge into ${displayName(target)}` : "Merge"}
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Text buttons here cost ~110px of a ~448px row and pushed the since-line
            into a three-line wrap. As icons they cost ~62px, which buys the text
            column back — so they stay on the header row rather than below it. */}
        <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid #1f1f35" }}>
          <div style={{ display: "grid", gridTemplateColumns: "auto auto minmax(0, 1fr)", alignItems: "start", gap: 10 }}>
          <button onClick={() => setSelectedFriend(null)} style={{ background: "none", border: "none", color: "#a78bfa", fontSize: 18, cursor: "pointer", padding: 0, lineHeight: "18px", flexShrink: 0 }}>←</button>
          <FriendAvatar name={displayName(f.name)} size={44} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, color: "#e2e0ff", lineHeight: 1.2, overflowWrap: "anywhere" }}>
              {displayName(f.name)}
              {profile.nickname && <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", fontWeight: 400, marginLeft: 8 }}>{f.name}</span>}
            </div>
            {/* * Just the name and whatever you've written about them. "since …" moved
                * into Details as a "first show" row, where it sits with the other
                * facts instead of being a second line of chrome under every name. */}
            <DetailSubtitle lines={[profile.contact, profile.note]} />
          </div>
          {/* Labelled, not icon-only. An unlabelled share glyph is the most
              ambiguous control on the page, and tooltips don't exist on touch. */}
          <div style={{ display: "flex", gap: 6, gridColumn: "1 / -1", justifyContent: "flex-end" }}>
            {f.shows.length > 0 && (
              <button onClick={() => setShowHistoryShare(true)} style={labelBtn}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                  <line x1="8.6" y1="10.6" x2="15.4" y2="6.4" /><line x1="8.6" y1="13.4" x2="15.4" y2="17.6" />
                </svg>
                Share
              </button>
            )}
            <button onClick={() => setEditingProfile({ nickname: profile.nickname || "", contact: profile.contact || "", note: profile.note || "" })} style={labelBtn}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              Edit
            </button>
          </div>
          </div>
        </div>

        <DetailTabs
          tabs={[['overview', 'Overview'], ['history', 'History'], ['photos', 'Photos'], ['stats', 'Stats']]}
          active={friendTab}
          onChange={setFriendTab}
        />

        {/* ── Send the history ────────────────────────────────────────────
            The shows together as one receipt, in the same style show receipts
            already use, sized to be screenshotted and sent to the person it's
            about. Capped, because 40 shows will not fit in a readable image. */}
        {/* ── Share ───────────────────────────────────────────────────────
            Same shape as a show's receipt — tabs across the top, Copy as image /
            Copy as text underneath — because it's the same idea aimed at a person
            rather than a night. Five cards: the show list, the numbers, a single
            year, a story-shaped one, and everything at once. */}
        {showHistoryShare && (() => {
          const newestFirstRows = [...f.sortedShows].reverse();
          const title = `${displayName(f.name).toUpperCase()} & YOU`;
          const span = f.firstShow && f.lastShow
            ? `${f.firstShow.date.slice(0, 4)}—${f.lastShow.date.slice(0, 4)}`
            : (f.firstShow?.date.slice(0, 4) || '');

          // * A receipt taller than ~22 rows stops being readable as an image, so a
          // * long history has to be trimmed. Rather than silently keeping the most
          // * recent, you pick — `sharePicked` null means "the default 22".
          const CAP = 22;
          const picked = sharePicked
            ? newestFirstRows.filter(c => sharePicked.includes(c.id))
            : newestFirstRows.slice(0, CAP);
          const overflow = sharePicked ? 0 : newestFirstRows.length - picked.length;
          const overCap = picked.length > CAP;

          const shareYears = [...new Set(f.sortedShows.map(c => c.date.slice(0, 4)))].reverse();
          const year = shareYear || shareYears[0];
          const yearRows = [...f.sortedShows].filter(c => c.date.slice(0, 4) === year);
          const yearRated = yearRows.filter(c => c.rating);
          const yearBest = [...yearRated].sort((a, b) => b.rating - a.rating)[0];

          const paper = { background: "#f4f1e8", color: "#2a2620", borderRadius: 5, padding: "18px 18px 20px", fontFamily: "'DM Mono', monospace", fontSize: 11 };
          const dash = { borderTop: "1px dashed #cfc9b8", margin: "12px 0 10px" };
          const head = { fontFamily: "'Syne', sans-serif", fontSize: 19, fontWeight: 800, letterSpacing: "0.02em", textAlign: "center" };
          const sub = { textAlign: "center", fontSize: 9, color: "#8a8578", letterSpacing: "0.08em", marginTop: 3 };
          const foot = { textAlign: "center", fontSize: 8.5, color: "#8a8578", marginTop: 13, letterSpacing: "0.08em" };
          const kv = { display: "flex", justifyContent: "space-between", gap: 8, padding: "2px 0" };
          const showRow = c => (
            <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "2.5px 0" }}>
              <span style={{ color: "#8a8578", width: 30, flexShrink: 0 }}>'{c.date.slice(2, 4)}</span>
              <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.artist.toUpperCase()}</span>
            </div>
          );

          const yearBars = (small) => {
            if (friendYears.length < 2) return null;
            const counts = friendYears.map(y => f.shows.filter(c => c.date.slice(0, 4) === y).length);
            const peak = Math.max(1, ...counts);
            const H = small ? 26 : 38;
            return (
              <>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: H }}>
                  {counts.map((n, i) => (
                    <div key={friendYears[i]} style={{ flex: 1, borderRadius: 2, background: "#2a2620", opacity: n === 0 ? 0.16 : 0.75, height: n === 0 ? 4 : Math.max(5, Math.round((n / peak) * H)) }} />
                  ))}
                </div>
                <div style={{ display: "flex", gap: 3, marginTop: 4 }}>
                  {friendYears.map(y => <span key={y} style={{ flex: 1, textAlign: "center", fontSize: 7, color: "#8a8578" }}>'{y.slice(2)}</span>)}
                </div>
              </>
            );
          };

          const numbersRows = [
            ["SHOWS TOGETHER", String(f.shows.length)],
            songNames.length > 0 && ["SONGS HEARD", String(songNames.length)],
            distinctVenues > 0 && ["VENUES", String(distinctVenues)],
            distinctCountries > 1 && ["COUNTRIES", String(distinctCountries)],
            duoCount > 0 && ["JUST US TWO", String(duoCount)],
          ].filter(Boolean);
          const numbersExtra = [
            topArtistShare && ["MOST SEEN", `${topArtistShare[0].toUpperCase()} ×${topArtistShare[1]}`],
            topVenueShare && ["USUAL SPOT", `${topVenueShare[0].toUpperCase()} ×${topVenueShare[1]}`],
            topStand && ["USUALLY", String(topStand[0]).toUpperCase()],
          ].filter(Boolean);

          const copyText = async () => {
            let lines;
            if (shareTab === 'numbers') {
              lines = [title, 'BY THE NUMBERS', '', ...numbersRows.map(([k, v]) => `${k}: ${v}`), ...numbersExtra.map(([k, v]) => `${k}: ${v}`), avgRating ? `AVG RATING: ★ ${avgRating}` : null];
            } else if (shareTab === 'year') {
              lines = [`${year} WITH ${displayName(f.name).toUpperCase()}`, `${yearRows.length} shows together`, '', ...yearRows.map(c => `${new Date(c.date + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}  ${c.artist}`)];
            } else {
              lines = [title, `${f.shows.length} shows together · ${span}`, '', ...picked.map(c => `${c.date.slice(0, 4)}  ${c.artist}`), overflow > 0 ? `+ ${overflow} more` : null];
            }
            try {
              if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
              await navigator.clipboard.writeText(lines.filter(l => l !== null).join('\n'));
              onNotify('Copied share text');
            } catch {
              onNotify('Could not copy text. Allow clipboard access and try again.');
            }
          };

          const copyImage = async () => {
            if (!historyShareRef.current) return;
            try {
              const canvas = await html2canvas(historyShareRef.current, { backgroundColor: '#f4f1e8', scale: 2 });
              canvas.toBlob(async blob => {
                if (!blob) { onNotify('Could not create image', 'error'); return; }
                try {
                  await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
                  onNotify('Copied as image');
                } catch {
                  // Clipboard image write not supported (e.g. Firefox) — fall back to a download
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url; a.download = `${displayName(f.name)}-and-me.png`.replace(/\s+/g, '-');
                  a.click();
                  URL.revokeObjectURL(url);
                  onNotify('Image downloaded');
                }
              }, 'image/png');
            } catch {
              onNotify('Could not create image', 'error');
            }
          };

          const showsCard = (
            <>
              <div style={head}>{title}</div>
              <div style={sub}>{f.shows.length} SHOWS · {span}</div>
              <div style={dash} />
              {picked.map(showRow)}
              {overflow > 0 && (
                <>
                  <div style={{ borderTop: "1px dashed #cfc9b8", margin: "10px 0" }} />
                  <div style={{ color: "#8a8578" }}>+ {overflow} MORE</div>
                </>
              )}
              <div style={foot}>*** SEE YOU AT THE NEXT ONE ***</div>
            </>
          );

          const numbersCard = (
            <>
              <div style={head}>{title}</div>
              <div style={sub}>BY THE NUMBERS</div>
              <div style={dash} />
              {numbersRows.map(([k, v]) => <div key={k} style={kv}><span>{k}</span><b>{v}</b></div>)}
              {numbersExtra.length > 0 && <div style={dash} />}
              {numbersExtra.map(([k, v]) => <div key={k} style={kv}><span>{k}</span><b>{v}</b></div>)}
              {avgRating && (
                <>
                  <div style={dash} />
                  <div style={{ ...kv, fontSize: 12 }}><b>AVG RATING</b><b>★ {avgRating}</b></div>
                </>
              )}
              <div style={foot}>*** {shareOfShows}% OF EVERYTHING I'VE SEEN ***</div>
            </>
          );

          const yearCard = (
            <>
              <div style={head}>{year} WITH {displayName(f.name).toUpperCase()}</div>
              <div style={sub}>{yearRows.length} SHOW{yearRows.length === 1 ? '' : 'S'} TOGETHER</div>
              <div style={dash} />
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 34, fontWeight: 800, textAlign: "center", lineHeight: 1, margin: "4px 0 2px" }}>{yearRows.length}</div>
              <div style={{ textAlign: "center", fontSize: 8, color: "#8a8578", letterSpacing: "0.08em" }}>SHOWS TOGETHER</div>
              <div style={dash} />
              {yearRows.map(c => (
                <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "2.5px 0" }}>
                  <span style={{ color: "#8a8578", width: 30, flexShrink: 0 }}>{new Date(c.date + "T00:00:00").toLocaleDateString("en-GB", { month: "short" }).toUpperCase()}</span>
                  <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.artist.toUpperCase()}</span>
                </div>
              ))}
              {yearBest && (
                <>
                  <div style={dash} />
                  <div style={kv}><span>BEST NIGHT</span><b>{yearBest.artist.toUpperCase()}</b></div>
                </>
              )}
              <div style={foot}>*** {year} ***</div>
            </>
          );

          const allCard = (
            <>
              <div style={head}>{title}</div>
              <div style={sub}>THE WHOLE THING · {span}</div>
              <div style={dash} />
              {numbersRows.slice(0, 3).map(([k, v]) => <div key={k} style={kv}><span>{k}</span><b>{v}</b></div>)}
              {avgRating && <div style={kv}><span>AVG</span><b>★ {avgRating}</b></div>}
              {friendYears.length > 1 && (
                <>
                  <div style={dash} />
                  {yearBars(true)}
                </>
              )}
              <div style={dash} />
              {picked.slice(0, 12).map(showRow)}
              {newestFirstRows.length > 12 && (
                <div style={{ color: "#8a8578", marginTop: 4 }}>+ {newestFirstRows.length - 12} MORE</div>
              )}
              <div style={foot}>*** SEE YOU AT THE NEXT ONE ***</div>
            </>
          );

          const tabs = [
            ['shows', 'Shows'],
            ['numbers', 'Numbers'],
            shareYears.length > 0 && ['year', 'Year'],
            ['all', 'All'],
          ].filter(Boolean);

          return (
            <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, overflowY: "auto" }} onClick={() => setShowHistoryShare(false)}>
              <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 340, margin: "auto" }}>

                <div style={{ display: "flex", gap: 5, marginBottom: 11 }}>
                  {tabs.map(([id, label]) => (
                    <button key={id} onClick={() => setShareTab(id)} style={{
                      flex: 1, border: "none", borderRadius: 8, padding: "7px 0", cursor: "pointer",
                      fontSize: 10, fontWeight: 700, fontFamily: "'DM Mono', monospace",
                      background: shareTab === id ? "#f4f1e8" : "rgba(244,241,232,0.15)",
                      color: shareTab === id ? "#2a2a2a" : "#f4f1e8",
                    }}>{label}</button>
                  ))}
                </div>

                {shareTab === 'year' && shareYears.length > 1 && (
                  <div style={{ display: "flex", gap: 5, marginBottom: 11, overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
                    {shareYears.map(y => (
                      <button key={y} onClick={() => setShareYear(y)} style={{
                        border: `1px solid ${year === y ? "#f4f1e8" : "rgba(244,241,232,0.3)"}`,
                        background: year === y ? "#f4f1e8" : "none",
                        color: year === y ? "#2a2a2a" : "#f4f1e8",
                        borderRadius: 99, padding: "4px 11px", cursor: "pointer", flexShrink: 0,
                        fontSize: 10.5, fontFamily: "'DM Mono', monospace", fontWeight: year === y ? 700 : 400,
                      }}>{y}</button>
                    ))}
                  </div>
                )}

                <div ref={historyShareRef} style={paper}>
                  {shareTab === 'shows' && showsCard}
                  {shareTab === 'numbers' && numbersCard}
                  {shareTab === 'year' && yearCard}
                  {shareTab === 'all' && allCard}
                </div>

                {/* Pick which shows make the cut. Only offered where it matters — a
                    history that already fits needs no editing. */}
                {(shareTab === 'shows' || shareTab === 'all') && newestFirstRows.length > CAP && (
                  <>
                    <button onClick={() => setSharePicking(p => !p)} style={{ width: "100%", marginTop: 9, background: "none", border: "1px solid rgba(244,241,232,0.3)", color: "#f4f1e8", borderRadius: 8, padding: "8px 0", fontSize: 10.5, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>
                      {sharePicking ? "Done choosing" : `Choose which shows (${picked.length} of ${newestFirstRows.length})`}
                    </button>
                    {sharePicking && (
                      <div style={{ marginTop: 8, maxHeight: 190, overflowY: "auto", background: "rgba(244,241,232,0.06)", border: "1px solid rgba(244,241,232,0.2)", borderRadius: 8, padding: "8px 10px" }}>
                        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                          <button onClick={() => setSharePicked(newestFirstRows.slice(0, CAP).map(c => c.id))} style={{ flex: 1, background: "none", border: "1px solid rgba(244,241,232,0.25)", color: "#f4f1e8", borderRadius: 6, padding: "5px 0", fontSize: 9.5, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>Latest {CAP}</button>
                          <button onClick={() => setSharePicked([])} style={{ flex: 1, background: "none", border: "1px solid rgba(244,241,232,0.25)", color: "#f4f1e8", borderRadius: 6, padding: "5px 0", fontSize: 9.5, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>None</button>
                        </div>
                        {newestFirstRows.map(c => {
                          const on = sharePicked ? sharePicked.includes(c.id) : newestFirstRows.slice(0, CAP).some(x => x.id === c.id);
                          return (
                            <button
                              key={c.id}
                              onClick={() => {
                                const base = sharePicked || newestFirstRows.slice(0, CAP).map(x => x.id);
                                setSharePicked(on ? base.filter(id => id !== c.id) : [...base, c.id]);
                              }}
                              style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: "4px 0", cursor: "pointer", textAlign: "left" }}
                            >
                              <span style={{ width: 14, height: 14, borderRadius: 4, flexShrink: 0, border: `1.5px solid ${on ? "#f4f1e8" : "rgba(244,241,232,0.35)"}`, background: on ? "#f4f1e8" : "none", color: "#2a2620", fontSize: 10, lineHeight: "11px", textAlign: "center", fontWeight: 700 }}>{on ? "✓" : ""}</span>
                              <span style={{ flex: 1, minWidth: 0, fontSize: 10.5, fontFamily: "'DM Mono', monospace", color: on ? "#f4f1e8" : "rgba(244,241,232,0.5)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                '{c.date.slice(2, 4)} {c.artist}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {overCap && (
                      <div style={{ marginTop: 7, fontSize: 9.5, color: "#e0a35f", fontFamily: "'DM Mono', monospace", lineHeight: 1.5 }}>
                        {picked.length} shows is a tall image — around {CAP} stays readable.
                      </div>
                    )}
                  </>
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button onClick={copyImage} style={{ flex: 1, background: "none", border: "1px solid rgba(244,241,232,0.3)", color: "#f4f1e8", borderRadius: 8, padding: "9px 0", fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>Copy as image</button>
                  <button onClick={copyText} style={{ flex: 1, background: "none", border: "1px solid rgba(244,241,232,0.3)", color: "#f4f1e8", borderRadius: 8, padding: "9px 0", fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>Copy as text</button>
                  <button onClick={() => setShowHistoryShare(false)} style={{ background: "none", border: "1px solid rgba(244,241,232,0.3)", color: "#f4f1e8", borderRadius: 8, padding: "9px 13px", fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: "pointer" }}>×</button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Overview keeps three numbers, no horizontal scrolling — one row that
            fits, rather than a rail you have to swipe. Spend isn't here because it
            has its own block on Stats. */}
        {friendTab === 'overview' && f.shows.length > 0 && (() => {
          const boxes = [
            { value: f.shows.length, label: 'shows', go: () => setFriendTab('history') },
            distinctVenues > 0 && { value: distinctVenues, label: distinctVenues === 1 ? 'venue' : 'venues' },
            avgRating && { value: `★ ${avgRating}`, label: 'avg' },
            distinctCountries > 1 && { value: distinctCountries, label: 'countries' },
          ].filter(Boolean).slice(0, 3);
          return (
            <div style={{ padding: "16px 16px 0" }}>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${boxes.length}, 1fr)`, gap: 6 }}>
                {boxes.map(({ value, label, go }) => (
                  <button
                    key={label}
                    onClick={go}
                    disabled={!go}
                    style={{ background: "#13131f", border: "none", borderRadius: 10, padding: "10px 8px", textAlign: "center", cursor: go ? "pointer" : "default", fontFamily: "inherit" }}
                  >
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: "var(--accent)", lineHeight: 1, whiteSpace: "nowrap" }}>
                      {value}{go && <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 2 }}>›</span>}
                    </div>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 4, whiteSpace: "nowrap" }}>{label}</div>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── Stats tab ───────────────────────────────────────────────────
            Everything countable lives here now, so Overview can be the short
            answer: where you went, and the few facts worth remembering. */}
        {friendTab === 'stats' && f.shows.length > 0 && (() => {
          // * Spend is gone entirely — it never said anything you'd act on, and it
          // * was the same number in a box, a block and the graph.
          const boxes = [
            { value: songNames.length, label: 'songs', sub: songsRepeated > 0 ? `${songsRepeated} twice+` : null, when: songNames.length > 0 },
            { value: `${shareOfShows}%`, label: 'of your shows', sub: `${f.shows.length} of ${past.length}`, when: past.length > 0 },
            { value: sharedGenres.size, label: 'shared genres', when: yourGenres.size > 0 && sharedGenres.size > 0 },
          ].filter(b => b.when);
          return (
            <div style={{ padding: "16px 16px 0" }}>
              {boxes.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${boxes.length}, 1fr)`, gap: 6, marginBottom: 16 }}>
                  {boxes.map(({ value, label, sub }) => (
                    <div key={label} style={{ background: "#13131f", borderRadius: 10, padding: "10px 8px", textAlign: "center" }}>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: "var(--accent)", lineHeight: 1, whiteSpace: "nowrap" }}>{value}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 4, whiteSpace: "nowrap" }}>{label}</div>
                      {sub && <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2, whiteSpace: "nowrap" }}>{sub}</div>}
                    </div>
                  ))}
                </div>
              )}

              {/* The share-of-your-shows bar used to sit here, directly under a box
                  showing the same percentage. One of them had to go, and the box is
                  the one that fits the row. */}
              {friendYears.length > 1 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
                    <span style={{ ...sectionLabel, marginBottom: 0 }}>Per year</span>
                    {/* Micro segmented control — symbols, not words, so it fits on the
                        card's own header line and costs no vertical space. */}
                    <div style={{ display: "inline-flex", gap: 2, background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 99, padding: 2 }}>
                      {/* Shows and ratings only — spend is gone from this page. */}
                      {[
                        { id: 'shows', label: 'shows' },
                        { id: 'rating', label: '★' },
                      ].map(m => (
                        <button
                          key={m.id}
                          onClick={() => setYearMetric(m.id)}
                          title={m.id === 'shows' ? 'Shows per year' : m.id === 'rating' ? 'Average rating per year' : 'Spent per year'}
                          style={{
                            border: "none", cursor: "pointer", borderRadius: 99, padding: "2px 8px",
                            fontFamily: "'DM Mono', monospace", fontSize: 9,
                            background: yearMetric === m.id ? "var(--accent)" : "transparent",
                            color: yearMetric === m.id ? "#0c0c14" : "#4a4870",
                            fontWeight: yearMetric === m.id ? 700 : 400,
                          }}
                        >{m.label}</button>
                      ))}
                    </div>
                  </div>
                  {(() => {
                    // * Each metric is scaled against its own peak — the bars show shape
                    // * across years, not a value you could read off an axis.
                    const values = friendYears.map(y => {
                      const inYear = f.shows.filter(c => c.date.slice(0, 4) === y);
                      if (yearMetric === 'shows') return inYear.length;
                      const rated = inYear.filter(c => c.rating);
                      return rated.length ? rated.reduce((a, c) => a + c.rating, 0) / rated.length : 0;
                    });
                    const peak = Math.max(1, ...values);
                    const colour = yearMetric === 'rating' ? '#facc15' : 'var(--accent)';
                    return (
                      <>
                        <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 44 }}>
                          {values.map((n, i) => (
                            <div key={friendYears[i]} title={`${friendYears[i]}: ${yearMetric === 'rating' ? (n ? `★ ${n.toFixed(1)}` : 'unrated') : `${n} show${n === 1 ? '' : 's'}`}`} style={{
                              flex: 1, borderRadius: 2,
                              height: n === 0 ? 4 : Math.max(6, Math.round((n / peak) * 44)),
                              background: n === 0 ? '#23223c' : colour,
                            }} />
                          ))}
                        </div>
                        <div style={{ display: "flex", gap: 4, marginTop: 5 }}>
                          {friendYears.map(y => (
                            <span key={y} style={{ flex: 1, textAlign: "center", fontFamily: "'DM Mono', monospace", fontSize: 8.5, color: 'var(--text-muted)' }}>{y.slice(2)}</span>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          );
        })()}

        {/* On this day — lives on Overview so it's seen without choosing a tab.
            Matches on month + day, so it surfaces a handful of times a year. */}
        {friendTab === 'overview' && (() => {
          const now = new Date();
          const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          const hits = f.shows.filter(c => c.date.slice(5) === mmdd && c.date.slice(0, 4) !== String(now.getFullYear()));
          if (hits.length === 0) return null;
          return hits.slice(0, 2).map(c => {
            const yearsAgo = now.getFullYear() - Number(c.date.slice(0, 4));
            const place = isOnline(c) ? formatOnlineLocation(c) : c.venue;
            const detail = [
              c.id === f.firstShow?.id ? "Your first show together" : null,
              c.rating > 0 ? "★".repeat(Math.min(c.rating, settings.ratingSystem || 5)) : null,
            ].filter(Boolean).join(" · ");
            return (
              <button key={c.id} onClick={() => openShow(c)} style={{ display: "block", width: "calc(100% - 32px)", textAlign: "left", margin: "14px 16px 0", borderRadius: 12, padding: "12px 13px", border: "1px solid #3a2f66", background: "linear-gradient(135deg, #1e1838, #14101f)", cursor: "pointer" }}>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--accent)" }}>
                  {yearsAgo} year{yearsAgo !== 1 ? 's' : ''} ago today
                </div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: "#e2e0ff", marginTop: 4, lineHeight: 1.15 }}>
                  {c.artist}{place ? ` at ${place}` : ''}
                </div>
                {detail && <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9.5, color: 'var(--text-muted)', marginTop: 3 }}>{detail}</div>}
              </button>
            );
          });
        })()}

        {/* ── Shared history ──────────────────────────────────────────────
            Every show together on one spine — oldest first by default, both ends
            marked, quiet stretches drawn, upcoming plans joined on at the future
            end. Replaces the old "Photos together" strip, the collapsed "All shows
            together" list and the separate "Upcoming together" block: each photo
            and each plan now sits in the night it belongs to. */}
        {friendTab === 'history' && (f.sortedShows.length > 0 || f.upcoming.length > 0) && (() => {
          // * Built ascending, then flipped for display, so "first"/"latest"/gaps are
          // * all reasoned about in real time order regardless of which way it's shown.
          const historyFilterOptions = [
            { id: 'all', label: 'All', available: true },
            { id: 'photos', label: '📷 With photos', available: f.sortedShows.some(c => c.photo) },
            { id: 'festivals', label: '🎪 Festivals', available: f.sortedShows.some(c => c.type === 'festival') },
            { id: 'rated', label: '★ 4+', available: f.sortedShows.some(c => (c.rating || 0) >= 4) },
          ].filter(o => o.available);

          const q = historySearch.trim().toLowerCase();
          const matchesHistoryFilter = c => (
            historyFilter === 'all'
            || (historyFilter === 'photos' && !!c.photo)
            || (historyFilter === 'festivals' && c.type === 'festival')
            || (historyFilter === 'rated' && (c.rating || 0) >= 4)
          ) && (!q || [c.artist, c.venue, c.city, c.tour].some(v => (v || '').toLowerCase().includes(q)));

          // * first/latest are always the real first and latest, not the first and
          // * latest of whatever's left after filtering.
          const allPastAsc = [...f.sortedShows];
          const firstId = allPastAsc[0]?.id;
          const latestId = allPastAsc[allPastAsc.length - 1]?.id;

          const pastAsc = allPastAsc.filter(matchesHistoryFilter);
          const upcomingAsc = [...f.upcoming].sort((a, b) => a.date.localeCompare(b.date)).filter(matchesHistoryFilter);

          // * Upcoming shows join the same spine at the future end, rather than
          // * sitting in a separate block below all the history.
          const entriesAsc = [
            ...pastAsc.map(c => ({ c, upcoming: false })),
            ...upcomingAsc.map(c => ({ c, upcoming: true })),
          ];
          const entries = newestFirst ? [...entriesAsc].reverse() : entriesAsc;

          const years = [];
          entries.forEach(e => {
            const y = e.c.date.slice(0, 4);
            const bucket = years[years.length - 1];
            if (bucket && bucket[0] === y) bucket[1].push(e);
            else years.push([y, [e]]);
          });
          const dayMonth = d => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
          const lastEntryId = entries[entries.length - 1]?.c.id;
          const ratingMax = settings.ratingSystem || 5;

          // * A quiet stretch between two shows together is the thing this page is
          // * actually about, so it gets drawn rather than left for you to work out.
          // * Only between two past shows — a gap before a plan isn't the same story.
          const GAP_MONTHS = 9;
          const gapBefore = {};
          entries.forEach((e, i) => {
            const prev = entries[i - 1];
            if (!prev || e.upcoming || prev.upcoming) return;
            const months = monthsBetween(prev.c.date, e.c.date);
            if (months >= GAP_MONTHS) gapBefore[e.c.id] = months;
          });
          return (
            <div style={{ padding: "12px 0 0" }}>
              {/* Same control row the Shows page uses — search, Sort, Filters — so
                  there's one pattern to learn rather than a bespoke set of chips. */}
              <div style={{ padding: "0 16px 10px", display: "flex", gap: 8, alignItems: "center" }}>
                <input aria-label="Search shows..."
                  value={historySearch} onChange={e => setHistorySearch(e.target.value)}
                  placeholder="Search shows..."
                  style={{ flex: 1, minWidth: 0, background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 8, color: "#c4c2f0", padding: "7px 11px", fontFamily: "'DM Sans', sans-serif", fontSize: 13, boxSizing: "border-box" }}
                />
                <button onClick={() => { setHistorySortOpen(s => !s); setHistoryFiltersOpen(false); }} style={{ background: historySortOpen || newestFirst ? "#1a1a30" : "none", border: `1px solid ${historySortOpen || newestFirst ? "#a78bfa" : "#1f1f35"}`, borderRadius: 99, padding: "5px 11px", cursor: "pointer", color: newestFirst ? "#a78bfa" : "#6b6a8f", fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: newestFirst ? 700 : 400, flexShrink: 0 }}>
                  Sort{newestFirst ? " ↕" : ""}
                </button>
                <button onClick={() => { setHistoryFiltersOpen(f2 => !f2); setHistorySortOpen(false); }} style={{ background: historyFiltersOpen || historyFilter !== 'all' ? "#1a1a30" : "none", border: `1px solid ${historyFiltersOpen || historyFilter !== 'all' ? "#a78bfa" : "#1f1f35"}`, borderRadius: 99, padding: "5px 11px", cursor: "pointer", color: historyFilter !== 'all' ? "#a78bfa" : "#6b6a8f", fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: historyFilter !== 'all' ? 700 : 400, flexShrink: 0 }}>
                  {historyFilter !== 'all' ? "Filters (1)" : "Filters"}
                </button>
              </div>

              {historySortOpen && (
                <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", margin: "0 16px 10px" }}>
                  {newestFirst && <button onClick={() => onUpdateSetting?.('friendTimelineNewestFirst', false)} style={{ marginBottom: 10, background: "none", border: "none", color: 'var(--text-muted)', fontSize: 11, cursor: "pointer", fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {[{ id: false, label: 'Oldest first' }, { id: true, label: 'Newest first' }].map(s => (
                      <button key={String(s.id)} onClick={() => onUpdateSetting?.('friendTimelineNewestFirst', s.id)} style={{ padding: "5px 11px", borderRadius: 99, fontSize: 11, cursor: "pointer", background: newestFirst === s.id ? "#a78bfa" : "#0c0c14", color: newestFirst === s.id ? "#0c0c14" : "#6b6a8f", border: `1px solid ${newestFirst === s.id ? "#a78bfa" : "#1f1f35"}`, fontFamily: "'DM Mono', monospace" }}>{s.label}</button>
                    ))}
                  </div>
                </div>
              )}

              {historyFiltersOpen && (
                <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", margin: "0 16px 10px" }}>
                  {historyFilter !== 'all' && <button onClick={() => setHistoryFilter('all')} style={{ marginBottom: 10, background: "none", border: "none", color: 'var(--text-muted)', fontSize: 11, cursor: "pointer", fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: historyFilterOptions.length > 1 ? 12 : 0 }}>
                    {historyFilterOptions.map(o => (
                      <button key={o.id} onClick={() => setHistoryFilter(o.id)} style={{ padding: "5px 11px", borderRadius: 99, fontSize: 11, cursor: "pointer", background: historyFilter === o.id ? "#a78bfa" : "#0c0c14", color: historyFilter === o.id ? "#0c0c14" : "#6b6a8f", border: `1px solid ${historyFilter === o.id ? "#a78bfa" : "#1f1f35"}`, fontFamily: "'DM Mono', monospace" }}>{o.label}</button>
                    ))}
                  </div>
                  {f.shows.some(c => c.photo) && (
                    <>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Photo size</div>
                      <div style={{ display: "flex", gap: 6 }}>
                        {[{ id: false, label: 'Large' }, { id: true, label: 'Small' }].map(o => (
                          <button key={String(o.id)} onClick={() => onUpdateSetting?.('friendTimelineCompact', o.id)} style={{ padding: "5px 11px", borderRadius: 99, fontSize: 11, cursor: "pointer", background: timelineCompact === o.id ? "#a78bfa" : "#0c0c14", color: timelineCompact === o.id ? "#0c0c14" : "#6b6a8f", border: `1px solid ${timelineCompact === o.id ? "#a78bfa" : "#1f1f35"}`, fontFamily: "'DM Mono', monospace" }}>{o.label}</button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              <div style={{ padding: "0 16px" }}>

              {pastAsc.length === 0 && upcomingAsc.length === 0 && (
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--text-muted)', padding: "14px 0" }}>
                  Nothing matches that filter.
                </div>
              )}

              {years.map(([year, shows]) => (
                <div key={year}>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: 'var(--text-muted)', margin: "12px 0 6px" }}>{year}</div>
                  {shows.map(({ c, upcoming }) => {
                    const isFirst = c.id === firstId;
                    const isLatest = c.id === latestId;
                    const isEnd = c.id === lastEntryId;
                    const place = isOnline(c) ? formatOnlineLocation(c) : [c.venue, c.city].filter(Boolean).join(" · ");
                    const others = getFriends(c).filter(n => n !== f.name);
                    const gap = gapBefore[c.id];
                    return (
                      <div key={c.id}>
                        {gap && (
                          <div style={{ display: "grid", gridTemplateColumns: "13px 1fr", gap: 9 }}>
                            <div style={{ display: "flex", justifyContent: "center" }}>
                              <span style={{ width: 0, borderLeft: "1px dashed #2a2a44", height: 26 }} />
                            </div>
                            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#3d3b5c", alignSelf: "center", paddingBottom: 2 }}>
                              {formatGap(gap)} apart
                            </div>
                          </div>
                        )}
                        <div style={{ display: "grid", gridTemplateColumns: "13px 1fr", gap: 9 }}>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <span style={{
                              width: 7, height: 7, borderRadius: "50%", marginTop: 5, flexShrink: 0,
                              background: upcoming || isFirst ? "none" : "var(--accent)",
                              border: upcoming ? "1.5px solid var(--accent)" : isFirst ? "1.5px solid #2e2e50" : "none",
                            }} />
                            {/* No trailing stub past whichever show is last on screen */}
                            <span style={{ width: upcoming ? 0 : 1, flex: 1, background: isEnd ? "none" : "#1e1e34", borderLeft: upcoming && !isEnd ? "1px dashed #2a2a44" : "none" }} />
                          </div>
                          <div style={{ paddingBottom: 11, minWidth: 0 }}>
                            <button onClick={() => openShow(c)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", width: "100%", minWidth: 0, display: "block" }}>
                              <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 12.5, color: upcoming ? "#c4c2f0" : "#e2e0ff", fontWeight: 600 }}>
                                    {c.artist}
                                    {upcoming && <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 8, color: "#818cf8", border: "1px solid #2f3570", borderRadius: 99, padding: "0 5px", marginLeft: 5 }}>upcoming</span>}
                                    {others.length === 0 && <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 8, color: "#f472b6", border: "1px solid #4a2440", borderRadius: 99, padding: "0 5px", marginLeft: 5 }}>just us</span>}
                                    {isLatest && <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 8, color: "#34d399", border: "1px solid #1c4a3a", borderRadius: 99, padding: "0 5px", marginLeft: 5 }}>latest</span>}
                                    {isFirst && <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 8, color: 'var(--text-muted)', border: "1px solid #2e2e50", borderRadius: 99, padding: "0 5px", marginLeft: 5 }}>first</span>}
                                  </div>
                                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: 'var(--text-muted)', marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {dayMonth(c.date)}{place ? ` · ${place}` : ""}
                                  </div>
                                  {!upcoming && c.rating > 0 && (
                                    <div style={{ fontSize: 9, color: "#a78bfa", marginTop: 2, letterSpacing: "0.5px" }}>
                                      {"★".repeat(Math.min(c.rating, ratingMax))}
                                    </div>
                                  )}
                                </div>
                                {/* Compact keeps the photo as a thumbnail on the row so the
                                    whole history stays scannable; large lets it breathe. */}
                                {c.photo && timelineCompact && (
                                  <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: 42, height: 42, borderRadius: 7, flexShrink: 0 }} />
                                )}
                              </div>
                              {c.photo && !timelineCompact && (
                                <PhotoImg path={c.photo} pos={c.photoPos} variant="detail" style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 9, marginTop: 6 }} />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
              </div>
            </div>
          );
        })()}

        {/* Photos tab — every night together that has a photo, as a grid. Same
            tile treatment as the Memories wall, captioned so it isn't anonymous. */}
        {friendTab === 'photos' && (() => {
          const allWithPhotos = [...f.shows].filter(c => c.photo).sort((a, b) => b.date.localeCompare(a.date));
          // * A photo from a show they attended isn't the same as a photo they're in.
          // * The toggle only appears once at least one photo has actually been tagged,
          // * so it stays invisible until tagging is something you've started doing.
          const inPhoto = allWithPhotos.filter(c => (c.photoTags || []).includes(f.name));
          const canFilter = inPhoto.length > 0 && inPhoto.length < allWithPhotos.length;
          const withPhotos = photosOnlyTagged && canFilter ? inPhoto : allWithPhotos;
          if (allWithPhotos.length === 0) {
            return (
              <EmptyState
                icon="📷"
                title="No photos together yet"
                detail={`Add a photo to a show you were both at and it'll show up here.`}
              />
            );
          }
          return (
            <>
            {/* Tagging lives here, where the photos are — not four taps deep inside
                a show's edit form, which is where nobody would ever find it. */}
            <div style={{ display: "flex", gap: 5, overflowX: "auto", WebkitOverflowScrolling: "touch", padding: "12px 12px 0" }}>
              {canFilter && [
                { id: false, label: `All ${allWithPhotos.length}` },
                { id: true, label: `${displayName(f.name)} is in ${inPhoto.length}` },
              ].map(o => (
                <button key={String(o.id)} onClick={() => setPhotosOnlyTagged(o.id)} style={chip(photosOnlyTagged === o.id)}>{o.label}</button>
              ))}
              <button onClick={() => setTaggingPhotos(t => !t)} style={chip(taggingPhotos)}>
                {taggingPhotos ? "Done tagging" : `Tag who's in these`}
              </button>
            </div>
            {taggingPhotos && (
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: 'var(--text-muted)', padding: "8px 12px 0", lineHeight: 1.5 }}>
                Tap a photo to mark whether {displayName(f.name)} is in it.
              </div>
            )}
            <div className="stagger-list" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 3, padding: "10px 10px 0" }}>
              {/* No caption — just the picture. The artist and date stay in the
                  tooltip and aria-label so the tile is still identifiable. */}
              {withPhotos.map(c => {
                const isIn = (c.photoTags || []).includes(f.name);
                return (
                  <button
                    key={c.id}
                    onClick={() => taggingPhotos ? togglePhotoTag(c, f.name) : openShow(c)}
                    title={`${c.artist} · ${formatDate(c.date)}`}
                    aria-label={taggingPhotos ? `${isIn ? 'Remove' : 'Add'} ${displayName(f.name)} from the photo at ${c.artist}, ${formatDate(c.date)}` : `${c.artist}, ${formatDate(c.date)}`}
                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "block", position: "relative" }}
                  >
                    <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: "100%", aspectRatio: "1", borderRadius: 4, opacity: taggingPhotos && !isIn ? 0.45 : 1 }} />
                    {taggingPhotos && (
                      <span style={{
                        position: "absolute", top: 5, right: 5, width: 19, height: 19, borderRadius: "50%",
                        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, lineHeight: 1,
                        background: isIn ? "var(--accent)" : "rgba(12,12,20,0.7)",
                        border: `1.5px solid ${isIn ? "var(--accent)" : "rgba(255,255,255,0.55)"}`,
                        color: "#0c0c14", fontWeight: 700,
                      }}>{isIn ? "✓" : ""}</span>
                    )}
                  </button>
                );
              })}
            </div>
            </>
          );
        })()}

        {/* Nothing logged yet — a friend added by hand, or one whose only shows are
            still ahead. The stack of empty cards below would say nothing, so don't
            render it at all. */}
        {friendTab !== 'photos' && f.shows.length === 0 && (
          <EmptyState
            icon="🎟"
            title={f.upcoming.length > 0 ? "Nothing together yet" : `No shows with ${displayName(f.name)} yet`}
            detail={f.upcoming.length > 0
              ? "Your first show together is still coming up — it'll move into the history once the date passes."
              : "Add them to a show you've been to and it'll appear here."}
          />
        )}

        {/* Shared container for Overview and Stats — each section below declares
            which tab it belongs to, so the split is visible in one place rather
            than duplicated across two nearly-identical blocks. */}
        {(friendTab === 'overview' || friendTab === 'stats') && (
        <div style={{ padding: "16px 16px" }}>
          {/* Details — stays on Overview: it's the short answer, not a statistic. */}
          {friendTab === 'overview' && f.shows.length > 0 && (() => {
            const aCount = {}; f.shows.forEach(c => { if (c.type !== 'festival') aCount[c.artist] = (aCount[c.artist] || 0) + 1; });
            const topA = Object.entries(aCount).sort((a, b) => b[1] - a[1])[0];
            const vCount = {}; f.shows.forEach(c => { if (c.venue) vCount[c.venue] = (vCount[c.venue] || 0) + 1; });
            const topV = Object.entries(vCount).sort((a, b) => b[1] - a[1])[0];
            // * "first together" and "most recent" are badged on the History spine and
            // * the boxes carry the counts, so neither is repeated here.
            const rows = [
              f.firstShow && ["first show", `${formatDate(f.firstShow.date)} · ${f.firstShow.artist}`],
              topA && topA[1] > 1 && ["most seen artist", `${topA[0]} (${topA[1]}×)`],
              topV && topV[1] > 1 && ["usual spot", `${topV[0]} (${topV[1]}×)`],
              // * "Where you stood" was already being collected as ticketType.
              topStand && ["usually", `${topStand[0]} (${topStand[1]}×)`],
            ].filter(Boolean);
            if (rows.length === 0) return null;
            return (
              <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid #1f1f35' }}>
                <div style={sectionLabel}>Details</div>
                {rows.map(([l, v], rowIndex) => (
                  <div key={l} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", borderBottom: rowIndex < rows.length - 1 ? "1px solid #1a1a2e" : "none" }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>{l}</span>
                    <span style={{ color: "#c4c2f0", fontSize: 12, textAlign: "right" }}>{v}</span>
                  </div>
                ))}
              </div>
            );
          })()}

          {/* The ones with feeling in them. favorite and criedSong are the most
              personal fields in the app and had never surfaced on a friend page. */}
          {friendTab === 'stats' && (favouriteShow || criedShow || bestRated) && (
            <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid #1f1f35' }}>
              <div style={sectionLabel}>The big ones</div>
              {favouriteShow && (
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", borderBottom: (bestRated && bestRated.id !== favouriteShow?.id) || criedShow ? "1px solid #1a1a2e" : "none" }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>favourite</span>
                  <span style={{ color: "#c4c2f0", fontSize: 12, textAlign: "right" }}>{favouriteShow.artist} · {favouriteShow.date.slice(0, 4)}</span>
                </div>
              )}
              {bestRated && bestRated.id !== favouriteShow?.id && (
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", borderBottom: criedShow ? "1px solid #1a1a2e" : "none" }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>best rated</span>
                  <span style={{ color: "#c4c2f0", fontSize: 12, textAlign: "right" }}>{bestRated.artist} · {"★".repeat(Math.min(bestRated.rating, settings.ratingSystem || 5))}</span>
                </div>
              )}
              {criedShow && (
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0" }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>cried at</span>
                  <span style={{ color: "#c4c2f0", fontSize: 12, textAlign: "right" }}>"{criedShow.criedSong}" · {criedShow.artist}</span>
                </div>
              )}
            </div>
          )}

          {friendTab === 'overview' && <MapRepair concerts={f.shows} settings={settings} onUpdateSetting={onUpdateSetting} includeSaved={false} />}
          {/* Map — reuses VenueMap and the coordinates already saved per venue. */}
          {friendTab === 'overview' && friendMapPoints.length > 0 && (
            <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid #1f1f35' }}>
              <div style={sectionLabel}>Where you went</div>
              <VenueMap points={friendMapPoints} height={170} interactive={false} clickOpensMaps />
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: 'var(--text-muted)', marginTop: 7 }}>
                {friendMapPoints.length} venues{distinctCountries > 1 ? ` · ${distinctCountries} countries` : ''}
              </div>
            </div>
          )}

          {/* Taste profile — needs at least a couple of genres across a few shows
              to say anything. One bar pinned at 100% is noise, not a profile. */}
          {friendTab === 'stats' && f.shows.length >= 3 && f.topGenres.length >= 2 && (
            <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid #1f1f35' }}>
              <div style={sectionLabel}>Taste profile</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {f.topGenres.map(([genre, count]) => (
                  <div key={genre} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 12, color: "#c4c2f0", minWidth: 90 }}>{genre}</span>
                    <div style={{ flex: 1, height: 6, background: "#0c0c14", borderRadius: 3, overflow: "hidden" }}>
                      <div style={{ height: "100%", borderRadius: 3, background: "#a78bfa", width: `${(count / f.topGenres[0][1]) * 100}%` }} />
                    </div>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", width: 20, textAlign: "right" }}>{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top artists — a "ranking" of artists you've each seen once is just the
              timeline again in a different order. Needs a repeat, or enough shows
              for the order to mean something. */}
          {friendTab === 'stats' && (f.shows.length >= 3 || (f.topArtists[0]?.[1] || 0) > 1) && f.topArtists.length > 0 && (
            <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: '1px solid #1f1f35' }}>
              <div style={sectionLabel}>Top artists together</div>
              {f.topArtists.slice(0, 6).map(([artist, count], i) => (
                <div key={artist} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: i < Math.min(f.topArtists.length, 6) - 1 ? 8 : 0 }}>
                  <span style={{ fontSize: 10, color: "#2e2e50", fontFamily: "'DM Mono', monospace", width: 18 }}>#{i+1}</span>
                  <span style={{ flex: 1, fontSize: 13, color: "#c4c2f0" }}>{artist}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{count}×</span>
                </div>
              ))}
            </div>
          )}


        </div>
        )}
      </div>
    );
  }

  if(friendScope)return (
    <div style={{padding:'20px 16px 100px'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:16}}>
        <div><div style={{fontFamily:"'Syne', sans-serif",fontSize:18,fontWeight:700,color:'#e2e0ff'}}>Together at this show</div><div style={{fontSize:12,color:'#9491b8',marginTop:4}}>{friendScope.length} friends · tap a name to open their page</div></div>
        <button type="button" onClick={()=>setFriendScope(null)} style={{background:'none',border:0,color:'var(--accent)',fontSize:12,padding:'10px 0',cursor:'pointer'}}>All friends</button>
      </div>
      {[...new Set(friendScope)].sort((a,b)=>displayName(a).localeCompare(displayName(b))).map(name=><button type="button" key={name} onClick={()=>setSelectedFriend(name)} style={{display:'flex',alignItems:'center',gap:12,width:'100%',padding:'12px 0',background:'none',border:0,borderBottom:'1px solid #1f1f35',textAlign:'left',cursor:'pointer',color:'#c4c2f0'}}>
        <span style={{width:34,height:34,borderRadius:'50%',display:'grid',placeItems:'center',flexShrink:0,background:'hsl('+friendColor(displayName(name))+', 55%, 22%)',fontSize:12}}>{friendInitials(displayName(name))}</span>
        <span style={{flex:1,fontSize:14}}>{displayName(name)}</span><span style={{color:'#9491b8'}}>›</span>
      </button>)}
    </div>
  );

  return (
    <div style={{ padding: "0 0 100px" }}>
      {/* The big number plus a prose line used to sit above the search box, pushing
          everything down. Same three figures now read as boxes, in the same style
          used on shows, artists and friends, and they sit under the controls so the
          page starts with something you can act on. */}
      {/* Search + sort + filters + add */}
      {friendScope&&<div style={{padding:'10px 16px',fontSize:12,color:'var(--accent)'}}>Friends at this show · {friendScope.join(', ')} <button onClick={()=>setFriendScope(null)} style={{background:'none',border:0,color:'inherit',cursor:'pointer'}}>Show all</button></div>}
      <div style={{ padding: "12px 16px 0", position: "relative", zIndex: 10 }}>
        {/* * Five controls on one row left the search box barely wider than the
            * buttons beside it. The view toggle and add button move up to their own
            * row — the same split Shows uses — and what's left is trimmed so the
            * field itself gets the space. */}
        <div style={{ display: "flex", gap: 6, alignItems: "center", justifyContent: "flex-end", marginBottom: 8 }}>
          <button onClick={() => onUpdateSetting('friendsCompactView', !compact)} style={{ background: compact ? '#1a1a30' : 'none', border: `1px solid ${compact ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '4px 9px', cursor: 'pointer', color: compact ? '#a78bfa' : '#6b6a8f', fontSize: 12, flexShrink: 0, lineHeight: 1 }} title={compact ? 'Switch to expanded view' : 'Switch to compact view'}>
            {compact ? '▤' : '☰'}
          </button>
          <button onClick={() => { setAddFriendInput(''); setShowAddFriendForm(true); }} aria-label="Add a friend" style={{ background: 'none', border: '1px solid #1f1f35', borderRadius: 99, width: 24, height: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#a78bfa', fontSize: 14, fontWeight: 700, flexShrink: 0 }}>+</button>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}>
          <input aria-label="Search friend..."
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search friend..."
            style={{ flex: 1, minWidth: 0, background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 8, color: "#c4c2f0", padding: "7px 11px", fontFamily: "'DM Sans', sans-serif", fontSize: 13, boxSizing: "border-box" }}
          />
          <button onClick={() => { setShowSortPanel(p => !p); setShowFriendFilters(false); }} style={{ background: showSortPanel || sortBy !== 'most-shows' ? '#1a1a30' : 'none', border: `1px solid ${showSortPanel || sortBy !== 'most-shows' ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '4px 9px', cursor: 'pointer', color: sortBy !== 'most-shows' ? '#a78bfa' : '#6b6a8f', fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: sortBy !== 'most-shows' ? 700 : 400, flexShrink: 0 }}>
            Sort{sortBy !== 'most-shows' ? ' ↕' : ''}
          </button>
          <button onClick={() => { setShowFriendFilters(f => !f); setShowSortPanel(false); }} style={{ background: showFriendFilters || activeFriendFilterCount > 0 ? '#1a1a30' : 'none', border: `1px solid ${showFriendFilters || activeFriendFilterCount > 0 ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '4px 9px', cursor: 'pointer', color: activeFriendFilterCount > 0 ? '#a78bfa' : '#6b6a8f', fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: activeFriendFilterCount > 0 ? 700 : 400, flexShrink: 0 }}>
            {activeFriendFilterCount > 0 ? `Filters (${activeFriendFilterCount})` : 'Filters'}
          </button>
        </div>

        {/* Hidden while searching — a count of everyone is noise when you're looking
            for one person. */}
        {!search && (() => {
          const regulars = friendEntries.filter(f => f.shows.length > 1).length;
          const soloShows = past.filter(c => getFriends(c).length === 0).length;
          const boxes = [
            { value: allFriends.length, label: allFriends.length === 1 ? 'friend' : 'friends', id: 'friends-total' },
            { value: regulars, label: regulars === 1 ? 'regular' : 'regulars', id: 'friends-regulars' },
            { value: soloShows, label: soloShows === 1 ? 'solo show' : 'solo shows', id: 'friends-solo' },
          ];
          return (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, marginBottom: 10 }}>
              {boxes.map(({ value, label, id }) => (
                <div key={label} style={{ background: "#13131f", borderRadius: 10, padding: "10px 8px", textAlign: "center" }}>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "var(--accent)", lineHeight: 1 }}>
                    <CountUp value={value} id={id} />
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 4 }}>{label}</div>
                </div>
              ))}
            </div>
          );
        })()}
        {showSortPanel && (
          <div style={{ background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, padding: '14px', marginBottom: 10 }}>
            {sortBy !== 'most-shows' && <button onClick={() => setSortBy('most-shows')} style={{ marginBottom: 10, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[{id:'most-shows',label:'Most shows'},{id:'alpha',label:'A–Z'},{id:'recent',label:'Most recent'}].map(s => (
                <button key={s.id} onClick={() => setSortBy(s.id)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: sortBy === s.id ? '#a78bfa' : '#0c0c14', color: sortBy === s.id ? '#0c0c14' : '#6b6a8f', border: `1px solid ${sortBy === s.id ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{s.label}</button>
              ))}
              <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} title="Flip direction" style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: '#0c0c14', color: '#a78bfa', border: '1px solid #2e2e50', fontFamily: "'DM Mono', monospace" }}>
                {sortDir === 'asc' ? '↑ asc' : '↓ desc'}
              </button>
            </div>
          </div>
        )}
        {showFriendFilters && (
          <div style={{ background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, padding: '14px', marginBottom: 10 }}>
            {activeFriendFilterCount > 0 && <button onClick={() => { setFilterMinTogether(0); setFilterHasUpcoming(false); }} style={{ marginBottom: 10, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Min. shows together</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[0, 2, 3, 5].map(n => (
                  <button key={n} onClick={() => setFilterMinTogether(n)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterMinTogether === n ? '#a78bfa' : '#0c0c14', color: filterMinTogether === n ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterMinTogether === n ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{n === 0 ? 'Any' : `${n}+`}</button>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Upcoming</div>
              <button onClick={() => setFilterHasUpcoming(u => !u)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterHasUpcoming ? '#a78bfa' : '#0c0c14', color: filterHasUpcoming ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterHasUpcoming ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>Has upcoming show together</button>
            </div>
          </div>
        )}
        {showAddFriendForm && (
          <ModalOverlay label="Add a friend" style={{ position: 'fixed', inset: 0, zIndex: 5000, background: '#000000cc', display: 'flex', alignItems: 'flex-end' }} onDismiss={() => setShowAddFriendForm(false)}>
            <div style={{ width: '100%', background: '#13131f', borderRadius: '16px 16px 0 0', padding: '20px 20px 40px', boxSizing: 'border-box' }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: '#e2e0ff' }}>Add a friend</div>
                <button onClick={() => setShowAddFriendForm(false)} aria-label="Close dialog" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
              </div>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>Name</div>
                <input aria-label="Name"
                  value={addFriendInput}
                  onChange={e => setAddFriendInput(e.target.value)}
                  placeholder="e.g. Sophie"
                  data-initial-focus
                  style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '9px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13 }}
                />
              </div>
              <button disabled={!addFriendInput.trim()} onClick={() => {
                const name = addFriendInput.trim();
                if (!name) return;
                const next = [...(settings.knownFriends || []), name];
                onUpdateSetting('knownFriends', next);
                setShowAddFriendForm(false);
                setSelectedFriend(name);
              }} style={{ width: '100%', background: '#a78bfa', border: 'none', borderRadius: 10, color: '#0c0c14', fontSize: 14, fontWeight: 700, padding: '12px', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", opacity: !addFriendInput.trim() ? 0.5 : 1 }}>
                Add
              </button>
            </div>
          </ModalOverlay>
        )}
      </div>

      {/* Inner circle — the three you've seen most. */}
      {podium.length === 3 && (() => {
        const [first, second, third] = podium;
        const plinth = (f, rank) => {
          const size = rank === 1 ? 58 : 44;
          const hue = friendColor(displayName(f.name));
          const color = rank === 1 ? 'var(--accent)' : rank === 2 ? '#818cf8' : '#f472b6';
          return (
            <button onClick={() => setSelectedFriend(f.name)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', flex: rank === 1 ? 1.22 : 1, minWidth: 0 }}>
              <div style={{
                width: size, height: size, borderRadius: '50%', flexShrink: 0,
                background: `hsl(${hue}, 55%, 22%)`,
                border: rank === 1 ? `2px solid hsl(${hue}, 60%, 52%)` : `1px solid hsl(${hue}, 55%, 40%)`,
                color: `hsl(${hue}, ${rank === 1 ? 75 : 70}%, ${rank === 1 ? 82 : 78}%)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: size * 0.36,
                boxShadow: rank === 1 ? '0 0 22px rgba(167,139,250,0.28)' : 'none',
              }}>{friendInitials(displayName(f.name))}</div>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: rank === 1 ? 14 : 12.5, fontWeight: 800, color: '#e2e0ff', lineHeight: 1.15, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayName(f.name)}</div>
              <div style={{ fontSize: 9.5, color: rank === 1 ? 'var(--accent)' : '#6b6a8f', fontFamily: "'DM Mono', monospace" }}>{f.shows.length} shows</div>
              <div style={{
                width: '100%', height: rank === 1 ? 52 : rank === 2 ? 34 : 24,
                borderRadius: '7px 7px 0 0',
                background: rank === 1 ? 'linear-gradient(180deg,#241d47,#141028)' : 'linear-gradient(180deg,#191830,#101020)',
                border: `1px solid ${rank === 1 ? '#3a2f66' : '#1f1f35'}`, borderBottom: 'none',
                display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 5,
                fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 13, color,
              }}>{rank}</div>
            </button>
          );
        };
        return (
          <>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, padding: '16px 16px 0' }}>
              {plinth(second, 2)}
              {plinth(first, 1)}
              {plinth(third, 3)}
            </div>
            <div style={{ height: 1, background: '#1f1f35', margin: '0 16px' }} />
          </>
        );
      })()}


      {/* Friend list */}
      <div style={{ padding: "0 16px" }}>
        {podium.length === 3 && (
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.09em', padding: '0 0 8px' }}>
            Everyone else · {listed.length}
          </div>
        )}
        {listed.map(({ name, shows, lastShow, topGenres, upcoming, byYear }) => (
          <button key={name} onClick={() => setSelectedFriend(name)} style={{
            width: "100%", textAlign: "left", background: "#13131f",
            border: "1px solid #1f1f35", borderLeft: "3px solid #2e2e4a",
            borderRadius: compact ? 8 : 10, padding: compact ? "7px 12px" : "12px 14px", cursor: "pointer", marginBottom: compact ? 4 : 8,
            display: "flex", alignItems: "center", gap: compact ? 8 : 12
          }}>
            {!compact && <FriendAvatar name={displayName(name)} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: compact ? 12 : 14, fontWeight: 700, color: "#e2e0ff", marginBottom: compact ? 0 : 3 }}><HighlightMatch text={displayName(name)} query={search} /></div>
              {!compact && lastShow && (() => {
                const monthsAgo = Math.floor((Date.now() - new Date(lastShow.date + 'T00:00:00').getTime()) / (1000 * 60 * 60 * 24 * 30));
                const recencyColor = monthsAgo <= 3 ? "#34d399" : monthsAgo <= 12 ? "#a78bfa" : "#4a4870";
                const recencyLabel = monthsAgo === 0 ? "this month" : monthsAgo === 1 ? "1 month ago" : monthsAgo < 12 ? `${monthsAgo}m ago` : monthsAgo < 24 ? "1y ago" : `${Math.floor(monthsAgo/12)}y ago`;
                return <div style={{ fontSize: 10, color: recencyColor, fontFamily: "'DM Mono', monospace", marginBottom: topGenres.length ? 4 : 0 }}>{recencyLabel} · {lastShow.artist}</div>;
              })()}
              {!compact && topGenres.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {topGenres.slice(0, 3).map(([g]) => (
                    <span key={g} style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", padding: "2px 6px", borderRadius: 99, background: "#1a1a30", color: 'var(--text-muted)' }}>{g}</span>
                  ))}
                </div>
              )}
            </div>
            {/* Expanded rows only — a compact row is one line of text and there's
                no room for bars without crowding the name. */}
            {!compact && shows.length > 0 && <YearBars byYear={byYear} />}
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div>
                <span style={{ fontFamily: "'Syne', sans-serif", fontSize: compact ? 13 : 18, fontWeight: 800, color: 'var(--text-muted)' }}>{shows.length}</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginLeft: 3 }}>shows</span>
              </div>
              {!compact && upcoming.length > 0 && <div style={{ fontSize: 9, color: "#818cf8", fontFamily: "'DM Mono', monospace", marginTop: 2 }}>+{upcoming.length} soon</div>}
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <EmptyState icon="👥" title="No friends found" detail="Try another search, or add friends to a show." />
        )}
      </div>
    </div>
  );
}

// The Artists tab: a list of every artist name found in the library, plus a
// per-artist page with a photo banner, stats, gallery and show history.
// * Like friends, artists are derived from name strings, not stored records. An
// * artist appears here if they headlined a show, played support, or were logged
// * as a festival act — so `concerts` has to be scanned three ways to build the list.
// * Per-artist customisation is stored in settings keyed by artist name, not on the
// * concerts: settings.artistPhotos[name] holds the banner's storage path, and
// * settings.artistInfoOverrides[name] holds manual info (debut date, discography
// * counts, key dates) plus that artist's page layout choices.
// ! Both are keyed by the raw display name, so renaming an artist orphans their
// ! banner and overrides.
// * `initialSelectedArtist` + `onInitialArtistConsumed` are the deep-link handshake:
// * ConcertTracker sets the name, this view opens it and then reports back so the
// * pending value is cleared and doesn't re-trigger. `onBackToOrigin` sends the user
// * back where they came from instead of to the artist list.
function ArtistsView({ concerts, onOpen, onNavigate = () => {}, settings = {}, onUpdateSetting = () => {}, onUpdateSettings = null, onSaveConcert = () => {}, onDetailChange = () => {}, initialSelectedArtist = null, onInitialArtistConsumed = () => {}, onBackToOrigin = null, onNotify = () => {} }) {
  const [selectedArtist, setSelectedArtist] = useRememberedState('ArtistsView.selectedArtist',initialSelectedArtist);
  const [artistTab, setArtistTab] = useRememberedState('ArtistsView.artistTab','overview');
  const [reframingArtistPhoto, setReframingArtistPhoto] = useState(false);
  const [bannerScrollY, setBannerScrollY] = useState(0);
  useEffect(() => {
    const el = document.getElementById('content-scroll');
    if (!el) return;
    const onScroll = () => setBannerScrollY(el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [selectedArtist]);
  const [bannerEditMode, setBannerEditMode] = useState(false);
  const [enteredViaArtist,setEnteredViaArtist] = useRememberedState('ArtistsView.enteredViaArtist',initialSelectedArtist);
  useEffect(()=>{if(initialSelectedArtist)setEnteredViaArtist(initialSelectedArtist)},[initialSelectedArtist]);
  useEffect(() => { if (initialSelectedArtist) { setSelectedArtist(initialSelectedArtist); onInitialArtistConsumed(); } }, [initialSelectedArtist]);
  const goBackFromArtist = () => {
    if (selectedArtist && selectedArtist === enteredViaArtist && onBackToOrigin) onBackToOrigin();
    else setSelectedArtist(null);
  };
  const [showArtistUpcoming, setShowArtistUpcoming] = useState(settings.artistSectionsDefaultOpen || false);
  const [showArtistHeadliner, setShowArtistHeadliner] = useState(settings.artistSectionsDefaultOpen || false);
  const [showArtistSupport, setShowArtistSupport] = useState(settings.artistSectionsDefaultOpen || false);
  const [showArtistSongs, setShowArtistSongs] = useState(settings.artistSectionsDefaultOpen || false);
  const [showArtistCovers, setShowArtistCovers] = useState(settings.artistSectionsDefaultOpen || false);
  const [artistPhotoUploading, setArtistPhotoUploading] = useState(false);
  const [photoImportPrompt, setPhotoImportPrompt] = useState(null);
  const [importingPhoto, setImportingPhoto] = useState(false);
  const [dragTileKey, setDragTileKey] = useState(null);
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 });
  const [showTileManager, setShowTileManager] = useState(false);
  const [spotifyRefetchTrigger, setSpotifyRefetchTrigger] = useState(0);
  const [reframingPolaroid, setReframingPolaroid] = useState(null);
  const dragStartRef = useRef(null);
  useEffect(() => { onDetailChange(selectedArtist !== null); return () => onDetailChange(false); }, [selectedArtist]);
  useChangedValue(() => { setArtistTab('overview'); setReframingArtistPhoto(false); setBannerEditMode(false); }, selectedArtist);
  useEffect(() => {
    if (!selectedArtist) return;
    const cached = (settings.artistSpotifyInfo || {})[selectedArtist];
    const cacheIsUseless = cached && typeof cached === 'object' && cached.genres == null;
    if (cached !== undefined && !cacheIsUseless && spotifyRefetchTrigger === 0) return; // already cached with real data (or cached-as-not-found)
    if (!settings.spotifyAccessToken) return; // Spotify not connected at all
    let cancelled = false;
    (async () => {
      try {
        const token = await getValidSpotifyToken(settings, onUpdateSettings || (async () => {})).catch(() => null);
        if (!token || cancelled) return;
        const r = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(selectedArtist)}&type=artist&limit=1`, { headers: { Authorization: `Bearer ${token}` } });
        if (!r.ok || cancelled) return;
        const data = await r.json();
        const item = data?.artists?.items?.[0];
        if (!item) { if (!cancelled) onUpdateSetting('artistSpotifyInfo', { ...(settings.artistSpotifyInfo || {}), [selectedArtist]: null }); return; }
        // Note: as of Spotify's Feb 2026 Developer Mode restrictions, artist
        // popularity, follower counts, and top-tracks are no longer available
        // to apps at this access tier — only url/genres/images still work.
        const info = {
          url: item.external_urls?.spotify || null,
          genres: item.genres || [],
          image: item.images?.[0]?.url || null,
          popularity: null,
          followers: null,
          topTrack: null,
          fetchedAt: Date.now(),
        };
        if (!cancelled) {
          onUpdateSetting('artistSpotifyInfo', { ...(settings.artistSpotifyInfo || {}), [selectedArtist]: info });
          const hasOwnPhoto = !!(settings.artistPhotos || {})[selectedArtist];
          const promptSeen = (settings.artistPhotoPromptSeen || {})[selectedArtist];
          if (info.image && !hasOwnPhoto && !promptSeen) {
            setPhotoImportPrompt({ artist: selectedArtist, image: info.image });
          }
        }
      } catch { /* silent — no artist info, not critical */ }
    })();
    return () => { cancelled = true; };
  }, [selectedArtist, spotifyRefetchTrigger]);
  useEffect(() => {
    if (!selectedArtist) return;
    if ((settings.artistMusicBrainzInfo || {})[selectedArtist] !== undefined) return; // already cached
    let cancelled = false;
    (async () => {
      try {
        const sr = await fetch(`https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(`artist:"${selectedArtist}"`)}&fmt=json&limit=1`);
        if (!sr.ok || cancelled) return;
        const sd = await sr.json();
        const artist = sd?.artists?.[0];
        if (!artist) { if (!cancelled) onUpdateSetting('artistMusicBrainzInfo', { ...(settings.artistMusicBrainzInfo || {}), [selectedArtist]: null }); return; }
        let albumCount = null, epCount = null, singleCount = null;
        try {
          await new Promise(r => setTimeout(r, 600)); // MusicBrainz rate-limits to 1 req/sec
          const rr = await fetch(`https://musicbrainz.org/ws/2/release-group?artist=${artist.id}&fmt=json&limit=100`);
          if (rr.ok) {
            const rd = await rr.json();
            const groups = rd['release-groups'] || [];
            albumCount = groups.filter(g => g['primary-type'] === 'Album').length || null;
            epCount = groups.filter(g => g['primary-type'] === 'EP').length || null;
            singleCount = groups.filter(g => g['primary-type'] === 'Single').length || null;
          }
        } catch { /* release breakdown is a nice-to-have */ }
        const info = {
          startDate: artist['life-span']?.begin || null,
          endDate: artist['life-span']?.end || null,
          type: artist.type || null, // "Group" or "Person" — the closest thing to solo/band
          country: artist.country || null,
          albumCount, epCount, singleCount,
          fetchedAt: Date.now(),
        };
        if (!cancelled) onUpdateSetting('artistMusicBrainzInfo', { ...(settings.artistMusicBrainzInfo || {}), [selectedArtist]: info });
      } catch { /* silent — MusicBrainz info is a bonus, not critical */ }
    })();
    return () => { cancelled = true; };
  }, [selectedArtist]);
  const [search, setSearch] = useRememberedState('ArtistsView.search',"");
  const [sortBy, setSortBy] = useRememberedState('ArtistsView.sortBy',"most-seen");
  const [sortDir, setSortDir] = useRememberedState('ArtistsView.sortDir','desc');
  const [filterGenre, setFilterGenre] = useRememberedState('ArtistsView.filterGenre',"all");
  const [filterMinSeen, setFilterMinSeen] = useRememberedState('ArtistsView.filterMinSeen',0);
  const [filterUpcoming, setFilterUpcoming] = useRememberedState('ArtistsView.filterUpcoming',false);
  const [filterUltGroup, setFilterUltGroup] = useRememberedState('ArtistsView.filterUltGroup',false);
  const [showFilters, setShowFilters] = useState(false);
  const [artistsCompact, setArtistsCompact] = useState(!!settings.artistsCompactView);
  useEffect(() => { setArtistsCompact(!!settings.artistsCompactView); }, [settings.artistsCompactView]);
  const [showSort, setShowSort] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [filterType, setFilterType] = useRememberedState('ArtistsView.filterType','all');
  const [showAddArtistForm, setShowAddArtistForm] = useState(false);
  const [addArtistInput, setAddArtistInput] = useState('');

  const scopedConcerts = concerts.filter(c => matchesShowType(c, filterType));

  // Group headliner shows by artist (festivals excluded — their name is not an artist)
  const artistMap = {};
  scopedConcerts.forEach(c => {
    if (c.type === 'festival') return;
    const key = c.artist.trim();
    if (!artistMap[key]) artistMap[key] = [];
    artistMap[key].push(c);
  });

  // Build support/guest/festival appearance map
  const supportAppearancesMap = {};
  scopedConcerts.forEach(c => {
    (c.support || []).forEach(s => {
      const name = getSupportName(s).trim();
      const role = getSupportRole(s);
      if (!supportAppearancesMap[name]) supportAppearancesMap[name] = [];
      supportAppearancesMap[name].push({ concert: c, role });
    });
    const lineupNames = new Set((c.support || []).map(s => getSupportName(s).trim().toLowerCase()));
    featuredGuests(c).forEach(name => {
      if (lineupNames.has(name.toLowerCase())) return;
      if (!supportAppearancesMap[name]) supportAppearancesMap[name] = [];
      supportAppearancesMap[name].push({ concert: c, role: 'guest' });
    });
    (c.acts || []).forEach(act => {
      const name = (act.name || '').trim();
      if (!supportAppearancesMap[name]) supportAppearancesMap[name] = [];
      supportAppearancesMap[name].push({ concert: c, role: 'festival', act });
    });
  });

  // Include support/festival-only artists in artistMap so they appear in the list
  Object.keys(supportAppearancesMap).forEach(name => {
    if (!artistMap[name]) artistMap[name] = [];
  });

  const allGenres = [...new Set(concerts.flatMap(c => getGenres(c)))].sort();

  const artistEntries = Object.entries(artistMap).map(([name, shows]) => {
    const pastShows = shows.filter(c => !c.wishlist && c.date && c.date !== '9999-12-31' && isPast(c.date));
    const upcomingShows = shows.filter(c => !c.wishlist && c.date && c.date !== '9999-12-31' && !isPast(c.date));
    const rated = pastShows.filter(c => c.rating);
    const avgRating = rated.length ? rated.reduce((s, c) => s + c.rating, 0) / rated.length : null;
    const sortedPast = [...pastShows].sort((a, b) => a.date.localeCompare(b.date));
    const firstShow = sortedPast[0] || null;
    const lastShow = sortedPast[sortedPast.length - 1] || null;
    const genreCount = {};
    shows.forEach(c => { getGenres(c).forEach(g => { genreCount[g] = (genreCount[g] || 0) + 1; }); });
    const topGenre = Object.entries(genreCount).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const supportApps = (supportAppearancesMap[name] || []).filter(a => !isWish(a.concert) && isPast(a.concert.date));
    const upcomingSupportApps = (supportAppearancesMap[name] || []).filter(a => !isWish(a.concert) && !isPast(a.concert.date));
    const supportCount = supportApps.filter(a => a.role === 'support').length;
    const guestCount = supportApps.filter(a => a.role === 'guest').length;
    const festivalCount = supportApps.filter(a => a.role === 'festival').length;
    const festivalActRatings = supportApps.filter(a => a.role === 'festival' && a.act?.rating);
    const festivalAvgRating = festivalActRatings.length ? festivalActRatings.reduce((s, a) => s + a.act.rating, 0) / festivalActRatings.length : null;
    const festivalNotes = supportApps.filter(a => a.role === 'festival' && a.act?.note).map(a => ({ date: actDate(a.concert.date, a.act), festival: a.concert.artist, note: a.act.note, concert: a.concert }));
    return { name, shows, pastShows, upcomingShows, upcomingSupportApps, pastCount: pastShows.length, avgRating, festivalAvgRating, festivalNotes, firstShow, lastShow, topGenre, supportApps, supportCount, guestCount, festivalCount };
  });

  // Artists you haven't seen yet, but want to — kept separate so they never
  // count toward "seen" stats.
  const existingArtistNames = new Set(artistEntries.map(a => a.name.toLowerCase()));
  const wantToSeeArtists = (settings.wantToSeeArtists || []).filter(w => !existingArtistNames.has(w.toLowerCase()));
  wantToSeeArtists.forEach(name => {
    artistEntries.push({
      name, shows: [], pastShows: [], upcomingShows: [], upcomingSupportApps: [], pastCount: 0, avgRating: null,
      firstShow: null, lastShow: null, topGenre: null, supportApps: [], supportCount: 0, guestCount: 0, festivalCount: 0,
      wantToSee: true,
    });
  });

  const activeFilterCount = [filterGenre !== 'all', filterMinSeen > 0, filterUpcoming, filterUltGroup].filter(Boolean).length;

  const sorted = artistEntries
    .filter(a => {
      if (search && !a.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterGenre !== 'all' && a.topGenre !== filterGenre) return false;
      if (filterMinSeen > 0 && (a.pastCount + a.supportCount + a.guestCount + a.festivalCount) < filterMinSeen) return false;
      if (filterUpcoming && a.upcomingShows.length === 0 && a.upcomingSupportApps.length === 0) return false;
      if (filterType !== 'all' && a.wantToSee) return false;

      if (filterUltGroup && !(settings.ultGroups || []).includes(a.name)) return false;
      return true;
    })
    .sort((a, b) => {
      const dir = sortDir === 'asc' ? -1 : 1;
      if (sortBy === 'most-seen') {
        const totA = a.pastCount + a.supportCount + a.guestCount + a.festivalCount;
        const totB = b.pastCount + b.supportCount + b.guestCount + b.festivalCount;
        return dir * (totB - totA) || a.name.localeCompare(b.name);
      }
      if (sortBy === 'alpha') return -dir * a.name.localeCompare(b.name);
      if (sortBy === 'recently-seen') return dir * (b.lastShow?.date || '').localeCompare(a.lastShow?.date || '');
      if (sortBy === 'rating') return dir * ((b.avgRating || 0) - (a.avgRating || 0)) || b.pastCount - a.pastCount;
      if (sortBy === 'cost-per-song') {
        const costOf = e => {
          const nonFest = e.pastShows.filter(c => c.type !== 'festival');
          const songs = nonFest.reduce((s, c) => s + getSongList(c.setlist).length, 0);
          const spend = nonFest.reduce((s, c) => s + ticketTotal(c) + (c.merch || []).reduce((m, x) => m + (parseFloat(x.price) || 0), 0), 0);
          return songs > 0 ? spend / songs : null;
        };
        const ca = costOf(a), cb = costOf(b);
        if (ca === null && cb === null) return a.name.localeCompare(b.name);
        if (ca === null) return 1;
        if (cb === null) return -1;
        return dir * (cb - ca);
      }
      return 0;
    });

  const getBorderColor = (count) => {
    if (count >= 5) return '#a78bfa';
    if (count >= 3) return '#6d5fa8';
    if (count >= 2) return '#3d3564';
    return '#2e2e4a';
  };

  useBackButton(goBackFromArtist, selectedArtist !== null);

  const [displayArtist, artistExiting] = useExitingValue(selectedArtist);
  if (displayArtist) {
    const selectedArtist = displayArtist;
    const shows = (artistMap[selectedArtist] || []).sort((a,b) => b.date.localeCompare(a.date));
    const pastShows = shows.filter(c => !c.wishlist && c.date && c.date !== '9999-12-31' && isPast(c.date));
    const upcomingShows = shows.filter(c => !c.wishlist && c.date && c.date !== '9999-12-31' && !isPast(c.date));
    const rated = pastShows.filter(c => c.rating);
    const avgRating = rated.length ? (rated.reduce((s,c) => s + c.rating, 0) / rated.length).toFixed(1) : null;
    const criedCount = pastShows.filter(c => (c.tags || []).includes('Cried')).length;
    const supportApps = (supportAppearancesMap[selectedArtist] || []).filter(a => isPast(a.concert.date)).sort((a,b) => b.concert.date.localeCompare(a.concert.date));
    const festivalActRatings = supportApps.filter(a => a.role === 'festival' && a.act?.rating);
    const festivalAvgRating = festivalActRatings.length ? (festivalActRatings.reduce((s, a) => s + a.act.rating, 0) / festivalActRatings.length).toFixed(1) : null;
    const festivalNotes = supportApps.filter(a => a.role === 'festival' && a.act?.note).map(a => ({ date: actDate(a.concert.date, a.act), festival: a.concert.artist, note: a.act.note, concert: a.concert })).sort((a,b) => b.date.localeCompare(a.date));
    const friendCount = {};
    pastShows.forEach(c => getFriends(c).forEach(f => { friendCount[f] = (friendCount[f] || 0) + 1; }));
    supportApps.forEach(a => getFriends(a.concert).forEach(f => { friendCount[f] = (friendCount[f] || 0) + 1; }));
    const topFriendSorted = Object.entries(friendCount).sort((a,b) => b[1]-a[1]);
    const topFriend = (topFriendSorted.length > 0 && (topFriendSorted.length === 1 || topFriendSorted[0][1] > topFriendSorted[1][1])) ? topFriendSorted[0] : null;
    const upcomingSupportApps = (supportAppearancesMap[selectedArtist] || []).filter(a => !isPast(a.concert.date)).sort((a,b) => a.concert.date.localeCompare(b.concert.date));
    const allUpcoming = [...upcomingShows, ...upcomingSupportApps.map(a => a.concert)].sort((a,b) => a.date.localeCompare(b.date));
    const supportOnlyCount = supportApps.filter(a => a.role === 'support').length;
    const guestOnlyCount = supportApps.filter(a => a.role === 'guest').length;
    const festivalOnlyCount = supportApps.filter(a => a.role === 'festival').length;
    const totalAppearances = pastShows.length + supportApps.length;
    const roleParts = [pastShows.length > 0 && `${pastShows.length} headliner`, supportOnlyCount > 0 && `${supportOnlyCount} support`, guestOnlyCount > 0 && `${guestOnlyCount} guest`, festivalOnlyCount > 0 && `${festivalOnlyCount} festival`].filter(Boolean);
    const artistSongCount = {};
    const artistSongAlbum = {};
    pastShows.forEach(c => getSongList(c.setlist).forEach(song => { const n = getSongName(song); artistSongCount[n] = (artistSongCount[n] || 0) + 1; if (!artistSongAlbum[n] && song?.albumName) artistSongAlbum[n] = song.albumName; }));
    supportApps.forEach(({ concert: c }) => getSongList((c.supportSetlists || {})[selectedArtist]).forEach(song => { const n = getSongName(song); artistSongCount[n] = (artistSongCount[n] || 0) + 1; if (!artistSongAlbum[n] && song?.albumName) artistSongAlbum[n] = song.albumName; }));
    const artistSongs = Object.entries(artistSongCount).sort((a,b) => b[1]-a[1]);

    // Songs of this artist covered by others
    const coversByOthers = [];
    scopedConcerts.filter(c => !isWish(c) && isPast(c.date)).forEach(c => {
      const checkSongs = (songList, performingArtist) => {
        if (performingArtist === selectedArtist) return;
        getSongList(songList).forEach(song => {
          if (getSongCover(song) === selectedArtist) {
            coversByOthers.push({ songName: getSongName(song), concert: c, performingArtist });
          }
        });
      };
      checkSongs(c.setlist, c.artist);
      Object.entries(c.supportSetlists || {}).forEach(([a, songs]) => checkSongs(songs, a));
    });
    const spotifyInfo = (settings.artistSpotifyInfo || {})[selectedArtist] || null;
    const bannerPhotoPath = (settings.artistPhotos || {})[selectedArtist] || null;
    const bannerPos = (settings.artistPhotoPos || {})[selectedArtist] || { x: 50, y: 50 };
    const bannerCredit = (settings.artistPhotoCredits || {})[selectedArtist];
    const saveBanner = async (file, credit = null) => {
      setArtistPhotoUploading(true);
      try {
        const path = await uploadArtistPhoto(selectedArtist, file);
        const changes = {
          artistPhotos: { ...(settings.artistPhotos || {}), [selectedArtist]: path },
          artistPhotoCredits: { ...(settings.artistPhotoCredits || {}), [selectedArtist]: credit },
          artistPhotoPos: { ...(settings.artistPhotoPos || {}), [selectedArtist]: { x: 50, y: 50 } },
        };
        if (onUpdateSettings) await onUpdateSettings({ ...settings, ...changes });
        else Object.entries(changes).forEach(([key, value]) => onUpdateSetting(key, value));
        setReframingArtistPhoto(true);
      } finally { setArtistPhotoUploading(false); }
    };
    const handleBannerRemove = () => {
      if (!bannerPhotoPath) return;
      if (!window.confirm(`Remove the photo for ${selectedArtist}?`)) return;
      const nextPhotos = { ...(settings.artistPhotos || {}) };
      const nextPos = { ...(settings.artistPhotoPos || {}) };
      delete nextPhotos[selectedArtist];
      delete nextPos[selectedArtist];
      onUpdateSetting('artistPhotos', nextPhotos);
      onUpdateSetting('artistPhotoCredits', { ...(settings.artistPhotoCredits || {}), [selectedArtist]: null });
      onUpdateSetting('artistPhotoPos', nextPos);
      setReframingArtistPhoto(false);
      // * Also drop the file itself — nothing else references it, and leaving it
      // * behind would silently eat storage quota. Failure here is not worth
      // * bothering the user about; the photo is already gone from the UI.
      deleteArtistPhoto(bannerPhotoPath).catch(() => { /* orphaned file, harmless */ });
    };
    return (
      <div className={artistExiting ? "slide-out-detail" : "slide-in-detail"} key={selectedArtist} style={{ padding: "0 0 100px" }}>
        {reframingArtistPhoto && bannerPhotoPath ? (
          <ArtistBannerReframe
            path={bannerPhotoPath}
            pos={bannerPos}
            onChange={p => onUpdateSetting('artistPhotoPos', { ...(settings.artistPhotoPos || {}), [selectedArtist]: p })}
            onDone={() => { setReframingArtistPhoto(false); setBannerEditMode(false); }}
          />
        ) : (
          <div style={{ height: 190, position: "relative", background: bannerPhotoPath ? undefined : "linear-gradient(160deg, #3a2a5c, #7a4a9e)", overflow: "hidden" }}>
            {bannerPhotoPath && <PhotoImg path={bannerPhotoPath} pos={bannerPos} style={{ width: "100%", height: 230, position: "absolute", top: -20, left: 0, transform: `translateY(${Math.min(bannerScrollY * 0.35, 40)}px)`, willChange: "transform" }} />}
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.8) 100%)" }} />
            {/* ! The app shell's header is hidden while a detail view is open, so these
                ! controls are the topmost thing on screen — they need the safe-area
                ! inset the shell header (36px top padding) would otherwise provide,
                ! or they land underneath the status bar. */}
            <button onClick={goBackFromArtist} style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top, 0px))", left: 16, background: "none", border: "none", color: "#fff", fontSize: 18, cursor: "pointer", zIndex: 2, textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>←</button>
            <div style={{ position: "absolute", top: "calc(12px + env(safe-area-inset-top, 0px))", right: 16, zIndex: 2, display: "flex", gap: 8 }}>
              {bannerEditMode && bannerPhotoPath && (
                <button onClick={() => setReframingArtistPhoto(true)} title="Move photo" style={{ background: "#0c0c14aa", border: "none", borderRadius: 99, color: "#fff", fontSize: 12, padding: "4px 9px", cursor: "pointer" }}>↕↔</button>
              )}
              {bannerEditMode && (
                <ArtistPhotoSearch key={selectedArtist} artist={selectedArtist} onChoose={saveBanner} disabled={artistPhotoUploading} hasPhoto={!!bannerPhotoPath} />
              )}
              {bannerEditMode && bannerPhotoPath && (
                <button onClick={handleBannerRemove} title="Remove photo" style={{ background: "#0c0c14aa", border: "none", borderRadius: 99, color: "#f87171", fontSize: 12, padding: "4px 9px", cursor: "pointer" }}>✕</button>
              )}
              <button onClick={() => setBannerEditMode(m => !m)} title="Edit" style={{ background: bannerEditMode ? "#a78bfa" : "#0c0c14aa", border: "none", borderRadius: 99, color: bannerEditMode ? "#0c0c14" : "#fff", fontSize: 11, fontWeight: 700, fontFamily: "'DM Mono', monospace", padding: "5px 11px", cursor: "pointer" }}>{bannerEditMode ? "Save edits" : "Edit"}</button>
            </div>
            <div style={{ position: "absolute", bottom: 14, left: 16, right: 16, zIndex: 2 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 800, color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,0.5)" }}>{selectedArtist}</div>
                {spotifyInfo?.url && <a href={spotifyInfo.url} target="_blank" rel="noopener noreferrer" title="Open on Spotify" style={{ color: "#3dd968", fontSize: 13, textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>●</a>}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 3 }}>
                <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>{totalAppearances}×</span>
                <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#fff", opacity: 0.9, textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>seen live</span>
              </div>
              {spotifyInfo?.genres?.[0] && (
                <div style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: "#fff", opacity: 0.8, marginTop: 2, textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>
                  {spotifyInfo.genres[0]}
                </div>
              )}
            </div>
          </div>
        )}

        {bannerPhotoPath && bannerCredit?.source?.startsWith('https://') && <a href={bannerCredit.source} target="_blank" rel="noopener noreferrer" style={{display:'block',padding:'5px 18px',fontSize:10,color:'#9491b8'}}>Photo source{bannerCredit.author ? ': '+bannerCredit.author : ''}{bannerCredit.license ? ' · '+bannerCredit.license : ''} · cropped/resized ↗</a>}
        {reframingPolaroid && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => setReframingPolaroid(null)}>
            <div onClick={e => e.stopPropagation()} style={{ background: "#13131f", border: "1px solid #2e2e50", borderRadius: 14, padding: 14, maxWidth: 320, width: "100%" }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 800, color: "#e2e0ff", marginBottom: 10 }}>Reposition photo</div>
              <ArtistBannerReframe
                path={reframingPolaroid.photo}
                pos={reframingPolaroid.photoPos}
                onChange={p => setReframingPolaroid(prev => ({ ...prev, photoPos: p }))}
                onDone={() => { onSaveConcert(reframingPolaroid); setReframingPolaroid(null); }}
              />
            </div>
          </div>
        )}
        {photoImportPrompt?.artist === selectedArtist && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => { onUpdateSetting('artistPhotoPromptSeen', { ...(settings.artistPhotoPromptSeen || {}), [selectedArtist]: true }); setPhotoImportPrompt(null); }}>
            <div onClick={e => e.stopPropagation()} style={{ background: "#13131f", border: "1px solid #2e2e50", borderRadius: 14, padding: 18, maxWidth: 320, width: "100%" }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: "#e2e0ff", marginBottom: 4 }}>Use this photo?</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>Found a photo for {selectedArtist} on Spotify.</div>
              <img src={photoImportPrompt.image} alt="" style={{ width: "100%", aspectRatio: "1/1", objectFit: "cover", borderRadius: 10, marginBottom: 14 }} />
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => { onUpdateSetting('artistPhotoPromptSeen', { ...(settings.artistPhotoPromptSeen || {}), [selectedArtist]: true }); setPhotoImportPrompt(null); }}
                  style={{ flex: 1, background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)', fontSize: 12, padding: "9px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>
                  I'll set my own
                </button>
                <button disabled={importingPhoto} onClick={async () => {
                    setImportingPhoto(true);
                    try {
                      const resp = await fetch(photoImportPrompt.image);
                      const blob = await resp.blob();
                      const file = new File([blob], 'artist.jpg', { type: blob.type || 'image/jpeg' });
                      const path = await uploadArtistPhoto(selectedArtist, file);
                      onUpdateSetting('artistPhotos', { ...(settings.artistPhotos || {}), [selectedArtist]: path });
                    } catch { /* if this fails, they can still add their own later */ }
                    onUpdateSetting('artistPhotoPromptSeen', { ...(settings.artistPhotoPromptSeen || {}), [selectedArtist]: true });
                    setImportingPhoto(false);
                    setPhotoImportPrompt(null);
                  }}
                  style={{ flex: 1, background: "#a78bfa", border: "none", borderRadius: 8, color: "#0c0c14", fontSize: 12, fontWeight: 700, padding: "9px", cursor: importingPhoto ? "default" : "pointer", fontFamily: "'DM Mono', monospace" }}>
                  {importingPhoto ? "Saving…" : "Use this photo"}
                </button>
              </div>
            </div>
          </div>
        )}
        <DetailTabs
          tabs={[['overview', 'Overview'], ['shows', 'Shows'], ['moments', 'Songs'], ['info', 'Info']]}
          active={artistTab}
          onChange={setArtistTab}
        />
        {/* Hero count + money stats — Overview tab */}
        {artistTab === 'overview' && (totalAppearances === 0 ? (
          <div style={{ padding: "14px 16px 0" }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>Haven't seen them live yet.</div>
            <button onClick={() => {
              const next = (settings.wantToSeeArtists || []).filter(w => w.toLowerCase() !== selectedArtist.toLowerCase());
              onUpdateSetting('wantToSeeArtists', next);
              setSelectedArtist(null);
            }} style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 8, color: 'var(--text-muted)', fontSize: 11, padding: '7px 12px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>
              Remove from want-to-see list
            </button>
          </div>
        ) : (() => {
          const priced = pastShows.filter(c => ticketTotal(c) > 0);
          const avgTicket = priced.length ? priced.reduce((a, c) => a + ticketTotal(c), 0) / priced.length : null;
          const totalSpentOnArtist = pastShows.reduce((s, c) => s + ticketTotal(c) + (c.merch || []).reduce((m, x) => m + (parseFloat(x.price) || 0), 0), 0);
          // Per-song figures only make sense for concerts (a festival's cost/setlist isn't
          // this artist's alone) — festivals are excluded here, not just under-counted.
          const nonFestShows = pastShows.filter(c => c.type !== 'festival');
          const totalSongsHeard = nonFestShows.reduce((s, c) => s + getSongList(c.setlist).length, 0);
          const nonFestSpend = nonFestShows.reduce((s, c) => s + ticketTotal(c) + (c.merch || []).reduce((m, x) => m + (parseFloat(x.price) || 0), 0), 0);
          const costPerSong = totalSongsHeard > 0 && nonFestSpend > 0 ? nonFestSpend / totalSongsHeard : null;
          const merchItems = pastShows.flatMap(c => c.merch || []);
          const merchSpend = merchItems.reduce((a, m) => a + (parseFloat(m.price) || 0), 0);
          const photos = pastShows.filter(c => c.photo);
          const isUltGroup = (settings.ultGroups || []).includes(selectedArtist);
          return (
            <>
              {(() => {
                const mb = (settings.artistMusicBrainzInfo || {})[selectedArtist] || null;
                const overrides = (settings.artistInfoOverrides || {})[selectedArtist] || {};
                const fandomName = (settings.artistFandomNames || {})[selectedArtist] || '';
                const country = overrides.country ?? (mb?.country || null);
                const debutYear = (overrides.debutDate ?? mb?.startDate) ? (overrides.debutDate ?? mb.startDate).slice(0, 4) : null;
                const albumCount = overrides.albumCount ?? (mb?.albumCount ?? null);
                const setOverride = (key, val) => onUpdateSetting('artistInfoOverrides', { ...(settings.artistInfoOverrides || {}), [selectedArtist]: { ...overrides, [key]: val } });

                // Every possible tile. `row` is its default row (1 = main, 2 = thinner secondary row).
                const allTiles = [
                  { key: 'rating', label: festivalAvgRating ? 'concert rating' : 'your rating', value: avgRating !== null ? `★${avgRating}` : null, color: '#a78bfa' },
                  { key: 'festivalRating', label: 'festival rating', value: festivalAvgRating ? `★${festivalAvgRating}` : null, color: '#f472b6' },
                  { key: 'cried', label: 'cried', value: criedCount > 0 ? `💧${criedCount}` : null, color: '#3a6ea5', pinned: true },
                  { key: 'topFriend', label: topFriend ? `top friend · ${topFriend[1]}×` : 'top friend', value: (topFriend && totalAppearances >= 3) ? topFriend[0] : null, color: '#a78bfa', onClick: () => onNavigate({ view: 'friends' }) },
                  { key: 'country', label: 'country', value: country, color: '#8b7fb0', editable: true, onEdit: v => setOverride('country', v) },
                  { key: 'debutYear', label: 'debuted', value: debutYear, color: '#8b7fb0', editable: true, editHint: 'edit in Dates', onEditClick: () => setArtistTab('info') },
                  { key: 'albumCount', label: 'albums', value: albumCount || null, color: '#8b7fb0', editable: true, numeric: true, onEdit: v => setOverride('albumCount', v ? parseInt(v) : null) },
                  { key: 'fandom', label: 'fandom', value: fandomName || null, color: '#8b7fb0', editable: true, onEdit: v => onUpdateSetting('artistFandomNames', { ...(settings.artistFandomNames || {}), [selectedArtist]: v }) },
                ];

                const config = (settings.artistTileConfig || {})[selectedArtist] || {};
                const hidden = config.hidden || [];
                const setConfig = patch => onUpdateSetting('artistTileConfig', { ...(settings.artistTileConfig || {}), [selectedArtist]: { ...config, ...patch } });

                const visible = allTiles.filter(t => (t.value !== null || bannerEditMode) && (t.pinned || !hidden.includes(t.key)));
                const ordered = (config.order || []).filter(k => visible.some(t => t.key === k));
                const rest = visible.filter(t => !ordered.includes(t.key)).map(t => t.key);
                const row1 = [...ordered, ...rest].map(k => visible.find(t => t.key === k)).filter(Boolean);

                const move = (key, dir) => {
                  const keys = row1.map(t => t.key);
                  const i = keys.indexOf(key);
                  const j = i + dir;
                  if (j < 0 || j >= keys.length) return;
                  [keys[i], keys[j]] = [keys[j], keys[i]];
                  setConfig({ order: keys });
                };
                const hide = key => setConfig({ hidden: [...hidden, key] });
                const unhide = key => setConfig({ hidden: hidden.filter(k => k !== key) });

                const startDrag = (e, key) => {
                  if (!bannerEditMode) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragStartRef.current = { key, x: e.clientX, y: e.clientY };
                  setDragTileKey(key);
                  setDragOffset({ dx: 0, dy: 0 });
                };
                const moveDrag = (e, key) => {
                  if (dragStartRef.current?.key !== key) return;
                  setDragOffset({ dx: e.clientX - dragStartRef.current.x, dy: 0 });
                };
                const endDrag = (e, key) => {
                  if (dragStartRef.current?.key !== key) return;
                  const dx = e.clientX - dragStartRef.current.x;
                  if (Math.abs(dx) > 32) move(key, dx > 0 ? 1 : -1);
                  dragStartRef.current = null;
                  setDragTileKey(null);
                  setDragOffset({ dx: 0, dy: 0 });
                };

                const renderTile = t => {
                  const dragging = dragTileKey === t.key;
                  return (
                    <div key={t.key}
                      {...(!bannerEditMode && t.onClick ? pressable(t.onClick) : {})}
                      onPointerDown={e => startDrag(e, t.key)}
                      onPointerMove={e => moveDrag(e, t.key)}
                      onPointerUp={e => endDrag(e, t.key)}
                      onPointerCancel={e => endDrag(e, t.key)}
                      style={{
                        background: "#0e0e1a", border: `1px solid ${dragging ? "#a78bfa" : "#1a1a2e"}`, borderRadius: 10, padding: "8px 4px", textAlign: "center",
                        cursor: t.onClick && !bannerEditMode ? "pointer" : bannerEditMode ? "grab" : "default", position: "relative",
                        touchAction: bannerEditMode ? "none" : "auto",
                        transform: dragging ? `translate(${dragOffset.dx}px, ${dragOffset.dy}px) scale(1.06)` : "none",
                        zIndex: dragging ? 5 : 1,
                        boxShadow: dragging ? "0 6px 16px rgba(0,0,0,0.4)" : "none",
                      }}>
                      {bannerEditMode && t.editable ? (
                        t.onEditClick ? (
                          <button onClick={t.onEditClick} style={{ background: "none", border: "none", width: "100%", padding: 0, cursor: "pointer" }}>
                            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700, color: t.color }}>{t.value || "edit"}</div>
                            <div style={{ fontSize: 7, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>{t.editHint}</div>
                          </button>
                        ) : (
                          <input aria-label={t.label} type={t.numeric ? 'number' : 'text'} defaultValue={t.value ?? ''} onBlur={e => t.onEdit(e.target.value)} placeholder={t.label}
                            style={{ width: "100%", background: "none", border: "none", color: t.color, fontFamily: "'Syne', sans-serif", fontSize: 12, fontWeight: 700, textAlign: "center", padding: 0 }} />
                        )
                      ) : (
                        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 800, color: t.color, lineHeight: 1.15, wordBreak: "break-word" }}>{t.value}</div>
                      )}
                      <div style={{ fontSize: 7.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4, textTransform: "uppercase" }}>{t.label}</div>
                    </div>
                  );
                };

                return (
                  <>
                    {row1.length > 0 && (
                      <div style={{ padding: "14px 16px 0" }}>
                        <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(row1.length, 4)}, minmax(0, 1fr))`, gap: 6 }}>
                          {row1.map(t => renderTile(t))}
                        </div>
                        {(() => {
                          const ratedShows = pastShows.filter(c => c.rating > 0).sort((a, b) => a.date.localeCompare(b.date));
                          if (ratedShows.length < 3) return null;
                          const w = 260, h = 30, max = 5, pad = 3;
                          const pts = ratedShows.map((c, i) => {
                            const x = (i / (ratedShows.length - 1)) * (w - pad * 2) + pad;
                            const y = h - pad - ((c.rating / max) * (h - pad * 2));
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          }).join(' ');
                          return (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, background: "#0e0e1a", border: "1px solid #1a1a2e", borderRadius: 10, padding: "8px 12px" }}>
                              <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginRight: 10 }}>Rating trend</span>
                              <svg role="img" aria-label={'Ratings out of 5, earliest first. ' + ratedShows.map(show => formatDate(show.date) + ': ' + show.rating).join(', ')} width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ flex: 1, minWidth: 0 }}>
                                <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2" />
                              </svg>
                            </div>
                          );
                        })()}
                        {spotifyInfo?.topTrack && (
                          <a href={spotifyInfo.topTrack.url || spotifyInfo.url || undefined} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginTop: 6, fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textDecoration: "none" }}>
                            ♪ Popular right now: <span style={{ color: "#c4c2f0" }}>"{spotifyInfo.topTrack.name}"</span>
                          </a>
                        )}
                      </div>
                    )}
                    {bannerEditMode && (
                      <div style={{ padding: "8px 16px 0" }}>
                        <div style={{ fontSize: 9, color: "#3a3858", fontFamily: "'DM Mono', monospace", marginBottom: 6 }}>hold and drag a tile left/right to reorder</div>
                        <button onClick={() => setShowTileManager(s => !s)} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)', fontSize: 11, padding: "5px 10px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>
                          {showTileManager ? "Hide tile list ▾" : "Show/hide tiles ▸"}
                        </button>
                        {showTileManager && (
                          <div style={{ marginTop: 8, background: "#13131f", border: "1px solid #1f1f35", borderRadius: 10, padding: "6px 12px" }}>
                            {allTiles.map(t => {
                              const isHidden = hidden.includes(t.key);
                              const hasValue = t.value !== null;
                              return (
                                <div key={t.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderTop: "1px solid #1f1f35" }}>
                                  <span style={{ fontSize: 12, color: hasValue ? "#c4c2f0" : "#4a4870" }}>{t.label}{!hasValue && !isHidden ? " (no data)" : ""}</span>
                                  {t.pinned ? (
                                    <span style={{ fontSize: 10, color: "#3a3858", fontFamily: "'DM Mono', monospace" }}>always on</span>
                                  ) : (
                                    <button onClick={() => isHidden ? unhide(t.key) : hide(t.key)} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 99, color: isHidden ? "#4a4870" : "#a78bfa", fontSize: 10, padding: "3px 10px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>
                                      {isHidden ? "Show" : "Hide"}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                            <div style={{ fontSize: 9, color: "#3a3858", fontFamily: "'DM Mono', monospace", paddingTop: 8 }}>Hiding never deletes the underlying info — it's still there if you show it again.</div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
              {spotifyInfo && (
                <div style={{ padding: "6px 16px 0", fontSize: 8, color: "#3a3858", fontFamily: "'DM Mono', monospace", display: "flex", alignItems: "center", gap: 8 }}>
                  <span>last pulled {(() => {
                    const days = Math.floor((Date.now() - spotifyInfo.fetchedAt) / 86400000);
                    if (days <= 0) return 'today';
                    if (days === 1) return 'yesterday';
                    if (days < 30) return `${days}d ago`;
                    return new Date(spotifyInfo.fetchedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
                  })()}</span>
                  <button onClick={() => {
                    const next = { ...(settings.artistSpotifyInfo || {}) };
                    delete next[selectedArtist];
                    onUpdateSetting('artistSpotifyInfo', next);
                    setSpotifyRefetchTrigger(n => n + 1);
                  }} style={{ background: "none", border: "none", color: "#3a6ea5", fontSize: 8, fontFamily: "'DM Mono', monospace", textDecoration: "underline", textUnderlineOffset: 2, cursor: "pointer", padding: 0 }}>refresh</button>
                </div>
              )}
              {(bannerEditMode || isUltGroup) && (
              <div style={{ padding: "10px 16px 0" }}>
                {bannerEditMode ? (
                  <button onClick={() => { const list = settings.ultGroups || []; onUpdateSetting('ultGroups', isUltGroup ? list.filter(n => n !== selectedArtist) : [...list, selectedArtist]); }} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 11, color: isUltGroup ? "#3a6ea5" : "#3a3858", fontFamily: "'DM Mono', monospace" }}>
                    {isUltGroup ? '◆ your ult group' : '◇ mark as ult group'}
                  </button>
                ) : (
                  <span style={{ fontSize: 11, color: "#3a6ea5", fontFamily: "'DM Mono', monospace" }}>◆ your ult group</span>
                )}
              </div>
              )}
              {pastShows.length > 0 && festivalOnlyCount > 0 && (
                <div style={{ display: "flex", gap: 16, padding: "6px 16px 0" }}>
                  <div><span style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#a78bfa" }}>{pastShows.length}×</span> <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>concerts</span></div>
                  <div><span style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#f472b6" }}>{festivalOnlyCount}×</span> <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>festivals</span></div>
                </div>
              )}
              <div style={{ padding: "6px 16px 0" }}>
                <DetailSubtitle lines={[
                  avgTicket !== null ? <>avg ticket <span style={{ color: "#c4c2f0" }}>€{avgTicket.toFixed(0)}</span></> : null,
                  merchItems.length > 0 ? `${merchItems.length} merch item${merchItems.length !== 1 ? 's' : ''} bought · €${merchSpend.toFixed(0)}` : null,
                  costPerSong ? <>€{costPerSong.toFixed(2)} / song</> : null,
                ]} />
              </div>
              {photos.length > 0 && (() => {
                const galleryStyle = settings.artistGalleryStyle || 'strip';

                if (galleryStyle === 'polaroid') {
                  const rotations = [-7, 5, -3, 6, -5, 4];
                  return (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "18px 10px", padding: "20px 24px 8px" }}>
                      {photos.map((c, i) => (
                        <button key={c.id} onClick={() => bannerEditMode ? setReframingPolaroid(c) : onOpen(c)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", transform: `rotate(${rotations[i % rotations.length]}deg)`, position: "relative" }}>
                          <div style={{ background: "#fff", borderRadius: 3, padding: "6px 6px 20px", boxShadow: "0 4px 10px rgba(0,0,0,0.35)" }}>
                            <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: 96, height: 108, borderRadius: 2, display: "block" }} />
                            <div style={{ position: "absolute", bottom: 4, left: 0, right: 0, textAlign: "center", fontSize: 11, color: "#8a8578", fontFamily: "'DM Mono', monospace" }}>{c.date.slice(0, 4)}</div>
                          </div>
                          <div style={{ position: "absolute", top: -6, left: 34, width: 26, height: 13, background: "rgba(255,220,150,0.55)", transform: `rotate(${-rotations[i % rotations.length] / 2}deg)` }} />
                          {bannerEditMode && (
                            <div style={{ position: "absolute", top: 4, right: -4, background: "#a78bfa", color: "#0c0c14", borderRadius: "50%", width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, transform: `rotate(${-rotations[i % rotations.length]}deg)` }}>↕↔</div>
                          )}
                        </button>
                      ))}
                    </div>
                  );
                }

                if (galleryStyle === 'pinned') {
                  const pinnedId = (settings.artistPinnedPhoto || {})[selectedArtist] || photos[0].id;
                  const pinned = photos.find(c => c.id === pinnedId) || photos[0];
                  const rest = photos.filter(c => c.id !== pinned.id);
                  return (
                    <div style={{ padding: "12px 16px 0" }}>
                      <button onClick={() => onOpen(pinned)} style={{ display: "block", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", position: "relative" }}>
                        <PhotoImg path={pinned.photo} pos={pinned.photoPos} variant="detail" style={{ width: "100%", aspectRatio: "16/10", borderRadius: 12 }} />
                        <span style={{ position: "absolute", bottom: 8, left: 10, fontSize: 10, color: "#fff", fontFamily: "'DM Mono', monospace", background: "rgba(0,0,0,0.45)", padding: "2px 8px", borderRadius: 99 }}>{formatDate(pinned.date)}</span>
                      </button>
                      {rest.length > 0 && (
                        <div style={{ display: "flex", gap: 6, marginTop: 8, overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
                          {/* Tapping a thumbnail opens the show, matching the strip and polaroid
                              galleries. Re-pinning lives on its own 📌 button so both actions fit. */}
                          {rest.map(c => (
                            <div key={c.id} style={{ position: "relative", flexShrink: 0 }}>
                              <button onClick={() => onOpen(c)} title={`${c.artist} · ${formatDate(c.date)}`} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "block" }}>
                                <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: 64, height: 64, borderRadius: 8 }} />
                                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3, textAlign: "left" }}>{c.date.slice(0, 4)}</div>
                              </button>
                              <button
                                onClick={() => onUpdateSetting('artistPinnedPhoto', { ...(settings.artistPinnedPhoto || {}), [selectedArtist]: c.id })}
                                title="Make this the pinned photo"
                                aria-label={`Pin the photo from ${formatDate(c.date)}`}
                                style={{ position: "absolute", top: 3, right: 3, background: "rgba(12,12,20,0.72)", border: "none", borderRadius: "50%", width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, cursor: "pointer", lineHeight: 1, padding: 0 }}
                              >📌</button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "12px 16px 0", WebkitOverflowScrolling: "touch" }}>
                    {photos.map(c => (
                      <button key={c.id} onClick={() => onOpen(c)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", flexShrink: 0 }}>
                        <PhotoImg path={c.photo} pos={c.photoPos} variant="detail" style={{ width: 128, aspectRatio: "16 / 10", borderRadius: 10 }} />
                        <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3, textAlign: "left" }}>{c.date.slice(0, 4)} · {isOnline(c) ? formatOnlineLocation(c) : c.venue}</div>
                      </button>
                    ))}
                  </div>
                );
              })()}
            </>
          );
        })())}
        {/* Moments tab: festival notes */}
        {artistTab === 'moments' && (
        <div style={{ padding: "14px 16px 0" }}>
        {festivalNotes.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Festival notes</div>
            {festivalNotes.map((a, i) => (
              <button key={i} onClick={() => onOpen(a.concert)} style={{ display: "block", width: "100%", textAlign: "left", background: "#13131f", border: "none", borderRadius: 8, padding: "8px 10px", marginBottom: 6, cursor: "pointer" }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 3 }}>{a.festival} · {formatDate(a.date)}</div>
                <div style={{ fontSize: 12, color: "#c4c2f0" }}>{a.note}</div>
              </button>
            ))}
          </div>
        )}
        {/* Songs heard live — dotted timeline style, matching Shows tab */}
        {artistSongs.length > 0 && (() => {
          const maxCount = Math.max(...artistSongs.map(([, n]) => n), 1);
          const hasAlbumData = artistSongs.some(([song]) => artistSongAlbum[song]);
          const songSort = (settings.artistTileConfig || {})[selectedArtist]?.songSort || 'mostSeen';
          const setSongSort = v => onUpdateSetting('artistTileConfig', { ...(settings.artistTileConfig || {}), [selectedArtist]: { ...((settings.artistTileConfig || {})[selectedArtist] || {}), songSort: v } });
          const sortedSongs = songSort === 'az' ? [...artistSongs].sort((a, b) => a[0].localeCompare(b[0])) : artistSongs;
          const songRow = (song, count, i, total) => {
            const criedHere = pastShows.some(c => c.criedSong === song);
            const barColor = criedHere ? "#3a6ea5" : "#a78bfa";
            return (
              <div key={song} style={{ display: "flex", gap: 12 }}>
                <div style={{ width: 12, display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: barColor, flexShrink: 0, marginTop: 12 }} />
                  {i < total - 1 && <div style={{ width: 2, flex: 1, background: "#1f1f35", marginTop: 4 }} />}
                </div>
                <button onClick={() => onNavigate({ view: 'songs', songSelect: { name: song, artist: selectedArtist }, fromArtist: selectedArtist })} style={{ flex: 1, minWidth: 0, textAlign: "left", background: "#0e0e1a", border: "1px solid #1f1f35", borderLeft: `3px solid ${barColor}`, borderRadius: 10, padding: "8px 12px", marginBottom: i < total - 1 ? 6 : 0, cursor: "pointer", position: "relative", overflow: "hidden" }}>
                  <div style={{ position: "absolute", inset: 0, width: `${(count / maxCount) * 100}%`, background: `linear-gradient(90deg, ${barColor}33, transparent)` }} />
                  <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#c4c2f0", fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
                      {song}
                      {criedHere && <span title="Cried to this one">💧</span>}
                    </span>
                    {count > 1 && <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>{count}×</span>}
                  </div>
                </button>
              </div>
            );
          };
          const sortOptions = [['mostSeen', 'Most seen'], ['az', 'A–Z'], ...(hasAlbumData ? [['album', 'Album']] : [])];
          const tileConfig = (settings.artistTileConfig || {})[selectedArtist] || {};
          const totalKnown = tileConfig.totalSongsKnown || null;
          const setTotalKnown = v => onUpdateSetting('artistTileConfig', { ...(settings.artistTileConfig || {}), [selectedArtist]: { ...tileConfig, totalSongsKnown: v ? parseInt(v) : null } });
          const setAlbumTotal = (album, v) => onUpdateSetting('artistTileConfig', { ...(settings.artistTileConfig || {}), [selectedArtist]: { ...tileConfig, albumTotals: { ...(tileConfig.albumTotals || {}), [album]: v ? parseInt(v) : null } } });
          const completionBar = (heard, total, key) => total > 0 && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ height: 5, background: "#1a1a2e", borderRadius: 99, overflow: "hidden" }}>
                <div style={{ width: `${Math.min(100, (heard / total) * 100)}%`, height: "100%", background: "#a78bfa" }} />
              </div>
            </div>
          );
          return (
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.1em" }}>Songs</span>
                <span style={{ fontSize: 10, color: "#4a3d70", fontFamily: "'DM Mono', monospace", background: "#181229", border: "1px solid #2e2350", borderRadius: 99, padding: "1px 7px" }}>{artistSongs.length}</span>
              </div>
              <div style={{ display: "flex", gap: 5 }}>
                {sortOptions.map(([id, label]) => (
                  <button key={id} onClick={() => setSongSort(id)} style={{ background: songSort === id ? "#a78bfa" : "#0e0e1a", border: `1px solid ${songSort === id ? "#a78bfa" : "#1f1f35"}`, borderRadius: 99, color: songSort === id ? "#0c0c14" : "#6b6a8f", fontSize: 10, padding: "3px 9px", cursor: "pointer", fontFamily: "'DM Mono', monospace", fontWeight: songSort === id ? 700 : 400 }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {(totalKnown || bannerEditMode) && songSort !== 'album' && (
              <div style={{ marginBottom: 12 }}>
                {bannerEditMode ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>
                    <span>Total known songs:</span>
                    <input aria-label="e.g. 40" type="number" value={totalKnown ?? ''} onChange={e => setTotalKnown(e.target.value)} placeholder="e.g. 40"
                      style={{ width: 60, background: "#0e0e1a", border: "1px solid #3a3560", borderRadius: 6, color: "#c4c2f0", fontFamily: "'DM Mono', monospace", fontSize: 11, padding: "3px 6px" }} />
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 4 }}>{artistSongs.length} of {totalKnown} songs heard live</div>
                    {completionBar(artistSongs.length, totalKnown, 'overall')}
                  </>
                )}
              </div>
            )}
            {songSort === 'album' && hasAlbumData ? (() => {
              const groups = {};
              artistSongs.forEach(([song, count]) => { const alb = artistSongAlbum[song] || 'Other'; (groups[alb] = groups[alb] || []).push([song, count]); });
              return Object.entries(groups).map(([album, songs]) => {
                const albumTotal = (tileConfig.albumTotals || {})[album] || null;
                return (
                <div key={album} style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 10, color: "#8b7fb0", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em" }}>{album}</div>
                    {bannerEditMode ? (
                      <input aria-label="total tracks" type="number" value={albumTotal ?? ''} onChange={e => setAlbumTotal(album, e.target.value)} placeholder="total tracks"
                        style={{ width: 70, background: "#0e0e1a", border: "1px solid #3a3560", borderRadius: 6, color: "#c4c2f0", fontFamily: "'DM Mono', monospace", fontSize: 10, padding: "2px 5px" }} />
                    ) : albumTotal ? (
                      <span style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{songs.length}/{albumTotal}</span>
                    ) : null}
                  </div>
                  {!bannerEditMode && albumTotal && completionBar(songs.length, albumTotal, album)}
                  {songs.map(([song, count], i) => songRow(song, count, i, songs.length))}
                </div>
                );
              });
            })() : sortedSongs.map(([song, count], i) => songRow(song, count, i, sortedSongs.length))}
          </div>
          );
        })()}
        {coversByOthers.length > 0 && (
          <div>
            <button onClick={() => setShowArtistCovers(s => !s)} style={{ width: "100%", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 0 8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.1em" }}>Covered by others</span>
                <span style={{ fontSize: 10, color: "#4a3d70", fontFamily: "'DM Mono', monospace", background: "#181229", border: "1px solid #2e2350", borderRadius: 99, padding: "1px 7px" }}>{coversByOthers.length}</span>
              </div>
              <span style={{ fontSize: 11, color: "#a78bfa", transform: showArtistCovers ? "rotate(180deg)" : "none", display: "inline-block", transition: "transform 0.2s" }}>▾</span>
            </button>
            {showArtistCovers && (
              <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 10, padding: "10px 12px" }}>
                {coversByOthers.map(({ songName, concert: c, performingArtist }, i) => (
                  <button key={`cover-${i}`} onClick={() => onOpen(c)} style={{
                    width: "100%", textAlign: "left", background: "none", border: "none",
                    borderBottom: i < coversByOthers.length - 1 ? "1px solid #1f1f35" : "none",
                    padding: "6px 0", cursor: "pointer",
                    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: "#c4c2f0", fontSize: 12, fontWeight: 500 }}>{songName}</div>
                      <div style={{ color: "#fb923c", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>↩ {performingArtist}</div>
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace", flexShrink: 0, textAlign: "right" }}>
                      {formatDate(c.date)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        </div>
        )}
        {/* Shows tab: Upcoming + a real chronological timeline of every appearance */}
        {artistTab === 'shows' && (
        <div style={{ padding: "14px 16px" }}>
          {allUpcoming.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <button onClick={() => setShowArtistUpcoming(s => !s)} style={{ width: "100%", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 0 8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10, color: "#818cf8", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.1em" }}>Upcoming</span>
                  <span style={{ fontSize: 10, color: "#4a4a8f", fontFamily: "'DM Mono', monospace", background: "#12122a", border: "1px solid #2e2e5a", borderRadius: 99, padding: "1px 7px" }}>{allUpcoming.length}</span>
                </div>
                <span style={{ fontSize: 11, color: "#818cf8", transform: showArtistUpcoming ? "rotate(180deg)" : "none", display: "inline-block", transition: "transform 0.2s" }}>▾</span>
              </button>
              {showArtistUpcoming && allUpcoming.map(c => <ArtistShowRow key={c.id} concert={c} onOpen={onOpen} showArtist={false} />)}
            </div>
          )}
          {(() => {
            const timelineItems = [
              ...pastShows.map(c => ({ concert: c, role: 'headliner' })),
              ...supportApps.map(a => ({ concert: a.concert, role: a.role })),
            ].sort((a, b) => a.concert.date.localeCompare(b.concert.date));
            if (timelineItems.length === 0) return null;
            const dotColor = role => role === 'headliner' ? '#a78bfa' : role === 'festival' ? '#f472b6' : role === 'guest' ? '#f472b6' : '#3d3564';
            return (
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12 }}>{timelineItems.length} shows</div>
                {timelineItems.map((item, i) => {
                  const c = item.concert;
                  const online = isOnline(c);
                  const borderColor = item.role === 'headliner' ? (c.favorite ? '#facc15' : '#a78bfa') : online ? ONLINE_COLOR : dotColor(item.role);
                  const friends = getFriends(c);
                  const vIcon = online ? '💻' : venueTypeIcon(c.venueSize, c.type === 'festival');
                  return (
                    <div key={`${c.id}-${item.role}`} style={{ display: "flex", gap: 12 }}>
                      <div style={{ width: 12, display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                        <div style={{ width: 8, height: 8, borderRadius: "50%", background: dotColor(item.role), flexShrink: 0, marginTop: 16 }} />
                        {i < timelineItems.length - 1 && <div style={{ width: 2, flex: 1, background: "#1f1f35", marginTop: 4 }} />}
                      </div>
                      <button onClick={() => onOpen(c)} style={{
                        flex: 1, minWidth: 0, textAlign: "left", background: "#0e0e1a",
                        border: "1px solid #1f1f35", borderLeft: `3px solid ${borderColor}`,
                        borderRadius: 10, padding: "10px 14px", cursor: "pointer",
                        marginBottom: i < timelineItems.length - 1 ? 14 : 0,
                        display: "flex", gap: 10, alignItems: "flex-start"
                      }}>
                        {c.photo && <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: 44, height: 44, borderRadius: 8, flexShrink: 0 }} />}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                            <span style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", fontWeight: 600, padding: "1px 5px", borderRadius: 99, background: item.role === 'headliner' ? "#1a1a30" : "#1a1030", color: item.role === 'headliner' ? "#a78bfa" : "#f472b6", textTransform: "uppercase" }}>{item.role}</span>
                            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{c.date.slice(0,4)}</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                            <div style={{ fontWeight: 700, fontSize: 13, color: "#e2e0ff", display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}>
                              {vIcon && <span style={{ flexShrink: 0 }}>{vIcon}</span>}
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{online ? formatOnlineLocation(c) : c.venue}</span>
                            </div>
                            {friends.length > 0 && (
                              <div style={{ display: "flex", flexShrink: 0 }}>
                                {friends.slice(0, 3).map((f, fi) => (
                                  <div key={f} title={f} style={{ width: 16, height: 16, borderRadius: "50%", background: ["#a78bfa", "#f472b6", "#3a6ea5"][fi % 3], color: "#0c0c14", fontSize: 8, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #0e0e1a", marginLeft: fi > 0 ? -6 : 0 }}>{f.charAt(0).toUpperCase()}</div>
                                ))}
                              </div>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>{formatDate(c.date)}</div>
                          {item.role === 'headliner' && c.rating > 0 && (
                            <div style={{ fontSize: 11, color: "#a78bfa", marginTop: 3 }}>{"★".repeat(c.rating)}</div>
                          )}
                          {item.role === 'headliner' && c.favorite && (
                            <div style={{ fontSize: 11, color: "#facc15", marginTop: 3 }}>★ all-time fave</div>
                          )}
                          {c.notes && (
                            <div style={{ fontSize: 11, color: "#8b89ab", marginTop: 3, fontStyle: "italic" }}>{c.notes.length > 80 ? c.notes.slice(0, 80) + "…" : c.notes}</div>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
        )}
        {/* Info tab: formation date, type, country, album count, fandom name */}
        {artistTab === 'info' && (() => {
          const mb = (settings.artistMusicBrainzInfo || {})[selectedArtist] || null;
          const overrides = (settings.artistInfoOverrides || {})[selectedArtist] || {};
          const debutDate = overrides.debutDate ?? mb?.startDate ?? null;
          const customDates = (settings.artistCustomDates || {})[selectedArtist] || [];
          const setCustomDates = list => onUpdateSetting('artistCustomDates', { ...(settings.artistCustomDates || {}), [selectedArtist]: list });
          return (
            <div style={{ padding: "14px 16px" }}>
              <ArtistMembers key={selectedArtist} artist={selectedArtist} profile={overrides} dates={customDates}
                onSave={details => onUpdateSetting('artistInfoOverrides', {
                  ...(settings.artistInfoOverrides || {}), [selectedArtist]: { ...overrides, ...details },
                })} />
              {/* The Numbers */}
              {(() => {
                const albums = overrides.albumCount ?? mb?.albumCount ?? null;
                const eps = overrides.epCount ?? mb?.epCount ?? null;
                const singles = overrides.singleCount ?? mb?.singleCount ?? null;
                const setDiscog = (key, val) => onUpdateSetting('artistInfoOverrides', { ...(settings.artistInfoOverrides || {}), [selectedArtist]: { ...overrides, [key]: val ? parseInt(val) : null } });
                if (!bannerEditMode && !albums && !eps && !singles) return null;
                const tile = (label, key, val) => (
                  <div style={{ background: "#0e0e1a", border: "1px solid #1a1a2e", borderRadius: 10, padding: "8px 4px", textAlign: "center" }}>
                    {bannerEditMode ? (
                      <input aria-label="0" type="number" value={val ?? ''} onChange={e => setDiscog(key, e.target.value)} placeholder="0"
                        style={{ width: "100%", background: "none", border: "none", color: "#8b7fb0", fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 800, textAlign: "center", padding: 0 }} />
                    ) : (
                      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 800, color: "#8b7fb0" }}>{val}</div>
                    )}
                    <div style={{ fontSize: 7, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4, textTransform: "uppercase" }}>{label}</div>
                  </div>
                );
                return (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 9, color: "#3a3858", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>The Numbers{bannerEditMode ? " (override MusicBrainz if wrong)" : ""}</div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
                      {tile("Albums", "albumCount", albums)}
                      {tile("EPs", "epCount", eps)}
                      {tile("Singles", "singleCount", singles)}
                    </div>
                  </div>
                );
              })()}
              {(() => {
                const isBirthday = d => /birthday/i.test(d.label || '');
                const isAward = d => /win|daesang|award|album of the year|song of the year|artist of the year|grand prize/i.test(d.label || '');
                const isRecurring = d => !isAward(d) && /\bday\b|anniversary/i.test(d.label || '');
                const birthdays = customDates.filter(d => isBirthday(d)).map(d => ({ ...d, i: customDates.indexOf(d) }));
                const recurringOther = customDates.filter(d => !isBirthday(d) && isRecurring(d)).map(d => ({ ...d, i: customDates.indexOf(d) }));
                const awards = customDates.filter(d => !isBirthday(d) && !isRecurring(d) && isAward(d)).map(d => ({ ...d, i: customDates.indexOf(d) }));
                const others = customDates.filter(d => !isBirthday(d) && !isRecurring(d) && !isAward(d)).map(d => ({ ...d, i: customDates.indexOf(d) }));
                const memberDateIndices = overrides.actType && overrides.actType !== 'solo' ? new Set(Object.values(memberBirthdays(overrides.members, customDates)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date || '')).map(d => d.index)) : new Set();
                const everyYear = [...birthdays.filter(d => bannerEditMode || !memberDateIndices.has(d.i)), ...recurringOther].sort((a, b) => (a.date || '').slice(5) < (b.date || '').slice(5) ? -1 : 1);
                const milestones = [
                  { label: 'Debut', date: debutDate, isDebut: true },
                  ...others,
                  ...awards,
                ];
                const editRow = d => (
                  <div key={d.i} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 8 }}>
                    <input value={d.label} onChange={e => setCustomDates(customDates.map((x, xi) => xi === d.i ? { ...x, label: e.target.value } : x))} placeholder="Label (e.g. First album)"
                      style={{ flex: 1, background: "#0c0c14", border: "1px solid #3a3560", borderRadius: 6, color: "#c4c2f0", fontFamily: "'DM Sans', sans-serif", fontSize: 12, padding: "5px 8px", minWidth: 0 }} />
                    <input type="date" value={d.date || ''} onChange={e => setCustomDates(customDates.map((x, xi) => xi === d.i ? { ...x, date: e.target.value } : x))}
                      style={{ background: "#0c0c14", border: "1px solid #3a3560", borderRadius: 6, color: "#c4c2f0", fontFamily: "'DM Mono', monospace", fontSize: 11, padding: "5px 6px" }} />
                    <button onClick={() => setCustomDates(customDates.filter((_, xi) => xi !== d.i))} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 14, cursor: "pointer", padding: 0 }}>×</button>
                  </div>
                );
                return (
                  <>
                    {/* Milestones — happened once */}
                    <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 10, padding: "12px 14px", marginBottom: 12 }}>
                      <div style={{ fontSize: 9, color: "#3a3858", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: bannerEditMode ? 8 : 4 }}>Milestones</div>
                      {milestones.map((d, mi) => d.isDebut ? (
                        <div key={"debut"} style={{ padding: "7px 0", borderTop: mi > 0 ? "1px solid #1f1f35" : "none" }}>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>Debut</div>
                          {bannerEditMode ? (
                            <input type="date" value={overrides.debutDate ?? mb?.startDate ?? ''}
                              onChange={e => onUpdateSetting('artistInfoOverrides', { ...(settings.artistInfoOverrides || {}), [selectedArtist]: { ...overrides, debutDate: e.target.value } })}
                              style={{ background: "#0c0c14", border: "1px solid #3a3560", borderRadius: 6, color: "#c4c2f0", fontFamily: "'DM Mono', monospace", fontSize: 11, padding: "4px 6px" }} />
                          ) : (
                            <div style={{ fontSize: 13, color: debutDate ? "#c4c2f0" : "#4a4870", fontFamily: "'DM Mono', monospace" }}>{debutDate || "—"}</div>
                          )}
                        </div>
                      ) : bannerEditMode ? editRow(d) : (
                        <div key={d.i} style={{ padding: "7px 0", borderTop: mi > 0 ? "1px solid #1f1f35" : "none" }}>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4, marginBottom: 2 }}>{d.label || "Untitled"}</div>
                          <div style={{ fontSize: 13, color: "#c4c2f0", fontFamily: "'DM Mono', monospace" }}>{d.date || "—"}</div>
                        </div>
                      ))}
                    </div>
                    {/* Every Year — recurring, sorted by month/day, passed ones dimmed */}
                    {everyYear.length > 0 && (() => {
                      const todayMD = new Date().toISOString().slice(5, 10);
                      const hasPassed = d => d.date && d.date.slice(5) < todayMD;
                      const isToday = d => d.date && d.date.slice(5) === todayMD;
                      return (
                      <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 10, padding: "12px 14px", marginBottom: 12 }}>
                        <div style={{ fontSize: 9, color: "#3a3858", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: bannerEditMode ? 8 : 10 }}>Every Year</div>
                        {bannerEditMode ? everyYear.map(d => editRow(d)) : everyYear.map((d, ei) => {
                          const passed = hasPassed(d), today = isToday(d);
                          const baseColor = today ? "#34d399" : isBirthday(d) ? "#a78bfa" : "#facc15";
                          const dotColor = passed ? `${baseColor}55` : baseColor;
                          return (
                            <div key={d.i} style={{ display: "flex", gap: 10 }}>
                              <div style={{ width: 12, display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                                <div style={{ width: today ? 10 : 8, height: today ? 10 : 8, borderRadius: "50%", background: dotColor, flexShrink: 0, marginTop: 4, boxShadow: today && !passed ? "0 0 6px #34d399aa" : "none" }} />
                                {ei < everyYear.length - 1 && <div style={{ width: 2, flex: 1, background: "#1f1f35", marginTop: 4 }} />}
                              </div>
                              <div style={{ flex: 1, minWidth: 0, opacity: passed ? 0.45 : 1, paddingBottom: ei < everyYear.length - 1 ? 18 : 0 }}>
                                <div style={{ fontSize: 10, color: today ? "#34d399" : "#7691a2", fontFamily: "'DM Mono', monospace", fontWeight: today ? 700 : 400 }}>{d.date ? new Date(d.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase() : "—"}{today ? " · TODAY" : ""}</div>
                                <div style={{ fontSize: 13, color: "#e2e0ff" }}>{(d.label || "Untitled").replace(/\s*birthday\s*/i, "'s birthday")}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      );
                    })()}
                  </>
                );
              })()}
              {bannerEditMode && (
                <button onClick={() => setCustomDates([...customDates, { label: '', date: '' }])} style={{ width: "100%", background: "none", border: "1px dashed #3a3560", borderRadius: 10, color: 'var(--text-muted)', fontSize: 12, padding: "10px", cursor: "pointer", fontFamily: "'DM Mono', monospace" }}>
                  + Add a date
                </button>
              )}
              {!bannerEditMode && customDates.length === 0 && !debutDate && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No dates yet — tap ✎ on the banner to add some.</div>
              )}
            </div>
          );
        })()}
      </div>
    );
  }

  // ── Artist overview stats ───────────────────────────────────────────────────
  const seenArtists = sorted.filter(a => a.pastCount + a.supportCount + a.guestCount + a.festivalCount > 0);
  const totalArtists = seenArtists.length;
  const uniqueGenres = new Set(seenArtists.flatMap(a => [...a.pastShows,...a.supportApps.map(x=>x.concert)].flatMap(c => getGenres(c)))).size;
  const pastArtists = seenArtists;
  const avgShowsPerArtist = pastArtists.length ? (pastArtists.reduce((s, a) => s + new Set([...a.pastShows,...a.supportApps.map(x=>x.concert)].map(c=>c.id)).size, 0) / pastArtists.length).toFixed(1) : null;
  const thisYear = String(new Date().getFullYear());
  const newThisYear = artistEntries.filter(a => {
    const pastSorted = [...a.pastShows].sort((x,y) => x.date.localeCompare(y.date));
    return pastSorted[0]?.date.startsWith(thisYear);
  }).length;
  const withUpcoming = artistEntries.filter(a => a.upcomingShows.length > 0).length;
  const headlinerOnly = artistEntries.filter(a => a.pastCount > 0 && a.supportCount === 0 && a.guestCount === 0 && a.festivalCount === 0).length;
  const supportDiscovered = artistEntries.filter(a => a.pastCount === 0 && (a.supportCount > 0 || a.guestCount > 0 || a.festivalCount > 0)).length;
  const mostSeen = [...artistEntries].sort((a,b) => b.pastCount - a.pastCount)[0];
  const longestGap = [...pastArtists]
    .map(a => ({ name: a.name, lastDate: a.lastShow?.date, gap: a.lastShow ? Math.floor((Date.now() - new Date(a.lastShow.date + 'T00:00:00').getTime()) / (1000*60*60*24*30)) : null }))
    .filter(a => a.gap !== null && a.gap > 6)
    .sort((a,b) => b.gap - a.gap)[0];

  return (
    <div style={{ padding: "0 0 100px" }}>
      {/* Artist overview header */}
      {(
        <div style={{ padding: "14px 16px 0" }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 34, fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}><CountUp value={totalArtists} id="artists-total" /></span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>artists seen</span>
          </div>
          {(uniqueGenres > 0 || avgShowsPerArtist) && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>
              {uniqueGenres} genre{uniqueGenres !== 1 ? 's' : ''}{avgShowsPerArtist ? `, ${avgShowsPerArtist} avg shows` : ''}
            </div>
          )}
        </div>
      )}

      {/* Type pills */}
      <div style={{ padding: '10px 16px 0', display: 'flex', gap: 6, alignItems: 'center' }}>
        {[['all','All'],['concerts','Shows'],['festivals','Fest']].map(([id,label]) => (
          <button key={id} onClick={() => setFilterType(id)} style={{ background:filterType===id?'#a78bfa':'none', border:`1px solid ${filterType===id?'#a78bfa':'#1f1f35'}`, borderRadius:99, padding:'5px 11px', cursor:'pointer', color:filterType===id?'#0c0c14':'#6b6a8f', fontSize:12, fontFamily:"'DM Mono', monospace", fontWeight:filterType===id?700:400, flexShrink:0 }}>{label}</button>
        ))}
        <div style={{ flex: 1 }} />
        <button onClick={() => onUpdateSetting('artistsCompactView', !artistsCompact)} style={{ background: artistsCompact ? '#1a1a30' : 'none', border: `1px solid ${artistsCompact ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: artistsCompact ? '#a78bfa' : '#6b6a8f', fontSize: 13, flexShrink: 0, lineHeight: 1 }} title={artistsCompact ? 'Switch to expanded view' : 'Switch to compact view'}>
          {artistsCompact ? '▤' : '☰'}
        </button>
        <button onClick={() => { setAddArtistInput(''); setShowAddArtistForm(true); }} aria-label="Add an artist you want to see" style={{ background: 'none', border: '1px solid #1f1f35', borderRadius: 99, width: 26, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#a78bfa', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>+</button>
      </div>

      {/* Add an artist you want to see */}
      {showAddArtistForm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 5000, background: '#000000cc', display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowAddArtistForm(false)}>
          <div style={{ width: '100%', background: '#13131f', borderRadius: '16px 16px 0 0', padding: '20px 20px 40px', boxSizing: 'border-box' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: '#e2e0ff' }}>Artist you want to see</div>
              <button onClick={() => setShowAddArtistForm(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
            </div>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>Artist name</div>
              <input aria-label="e.g. Fontaines D.C."
                value={addArtistInput}
                onChange={e => setAddArtistInput(e.target.value)}
                placeholder="e.g. Fontaines D.C."
                autoFocus
                style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '9px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13 }}
              />
            </div>
            <button disabled={!addArtistInput.trim()} onClick={() => {
              const name = addArtistInput.trim();
              if (!name) return;
              const next = [...(settings.wantToSeeArtists || []), name];
              onUpdateSetting('wantToSeeArtists', next);
              setShowAddArtistForm(false);
              setSelectedArtist(name);
            }} style={{ width: '100%', background: '#a78bfa', border: 'none', borderRadius: 10, color: '#0c0c14', fontSize: 14, fontWeight: 700, padding: '12px', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", opacity: !addArtistInput.trim() ? 0.5 : 1 }}>
              Add
            </button>
          </div>
        </div>
      )}

      {/* Search + sort + filters */}
      <div style={{ padding: "8px 16px 0", position: "relative", zIndex: 10 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
          <input aria-label="Search artist..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search artist..."
            style={{ flex: 1, minWidth: 0, background: '#0c0c14', border: '1px solid #1f1f35', borderRadius: 8, color: '#c4c2f0', padding: '7px 11px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, boxSizing: 'border-box' }}
          />
          <button onClick={() => { setShowSort(s => !s); setShowFilters(false); }} style={{ background: showSort || sortBy !== 'most-seen' ? '#1a1a30' : 'none', border: `1px solid ${showSort || sortBy !== 'most-seen' ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: sortBy !== 'most-seen' ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: sortBy !== 'most-seen' ? 700 : 400, flexShrink: 0 }}>
            Sort{sortBy !== 'most-seen' ? ' ↕' : ''}
          </button>
          <button onClick={() => { setShowFilters(f => !f); setShowSort(false); }} style={{ background: showFilters || activeFilterCount > 0 ? '#1a1a30' : 'none', border: `1px solid ${showFilters || activeFilterCount > 0 ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: activeFilterCount > 0 ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: activeFilterCount > 0 ? 700 : 400, flexShrink: 0 }}>
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
          </button>
        </div>

        {showSort && (
          <div style={{ background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, padding: '14px', marginBottom: 10 }}>
            {sortBy !== 'most-seen' && <button onClick={() => setSortBy('most-seen')} style={{ marginBottom: 10, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {[{id:'most-seen',label:'Most seen'},{id:'alpha',label:'A–Z'},{id:'recently-seen',label:'Recently seen'},{id:'rating',label:'Avg rating'},{id:'cost-per-song',label:'€ / song'}].map(s => (
                <button key={s.id} onClick={() => setSortBy(s.id)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: sortBy === s.id ? '#a78bfa' : '#0c0c14', color: sortBy === s.id ? '#0c0c14' : '#6b6a8f', border: `1px solid ${sortBy === s.id ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{s.label}</button>
              ))}
              <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} title="Flip direction" style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: '#0c0c14', color: '#a78bfa', border: '1px solid #2e2e50', fontFamily: "'DM Mono', monospace" }}>
                {sortDir === 'asc' ? '↑ asc' : '↓ desc'}
              </button>
            </div>
          </div>
        )}

        {showFilters && (
          <div style={{ background: '#13131f', border: '1px solid #1f1f35', borderRadius: 12, padding: '14px', marginBottom: 10 }}>
            {activeFilterCount > 0 && <button onClick={() => { setFilterGenre('all'); setFilterMinSeen(0); setFilterUpcoming(false); setFilterUltGroup(false); }} style={{ marginBottom: 10, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Times seen</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[{v:0,label:'All'},{v:2,label:'2+'},{v:3,label:'3+'},{v:5,label:'5+'}].map(opt => (
                  <button key={opt.v} onClick={() => setFilterMinSeen(opt.v)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterMinSeen === opt.v ? '#a78bfa' : '#0c0c14', color: filterMinSeen === opt.v ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterMinSeen === opt.v ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{opt.label}</button>
                ))}
              </div>
            </div>
            {allGenres.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Genre</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(() => {
                    const _top = allGenres.slice(0,3); const _rest = allGenres.slice(3);
                    return (<>
                      <button onClick={() => setFilterGenre('all')} style={{ padding:'4px 10px', borderRadius:99, fontSize:11, cursor:'pointer', background:filterGenre==='all'?'#a78bfa':'#0c0c14', color:filterGenre==='all'?'#0c0c14':'#6b6a8f', border:`1px solid ${filterGenre==='all'?'#a78bfa':'#1f1f35'}`, fontFamily:"'DM Mono', monospace" }}>All</button>
                      {_top.map(g => <button key={g} onClick={() => setFilterGenre(filterGenre===g?'all':g)} style={{ padding:'4px 10px', borderRadius:99, fontSize:11, cursor:'pointer', background:filterGenre===g?'#a78bfa':'#0c0c14', color:filterGenre===g?'#0c0c14':'#6b6a8f', border:`1px solid ${filterGenre===g?'#a78bfa':'#1f1f35'}`, fontFamily:"'DM Mono', monospace" }}>{g}</button>)}
                      {_rest.length > 0 && <select value={_rest.includes(filterGenre)?filterGenre:''} onChange={e => e.target.value && setFilterGenre(e.target.value)} style={{ background:_rest.includes(filterGenre)?'#a78bfa':'#0c0c14', border:`1px solid ${_rest.includes(filterGenre)?'#a78bfa':'#1f1f35'}`, borderRadius:99, color:_rest.includes(filterGenre)?'#0c0c14':'#6b6a8f', fontFamily:"'DM Mono', monospace", fontSize:11, padding:'4px 8px', cursor:'pointer', WebkitAppearance:'none', appearance:'none' }}><option value=''>more ▾</option>{_rest.map(g => <option key={g} value={g}>{g}</option>)}</select>}
                    </>);
                  })()}
                </div>
              </div>
            )}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Upcoming only</div>
              <button onClick={() => setFilterUpcoming(f => !f)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterUpcoming ? '#818cf8' : '#0c0c14', color: filterUpcoming ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterUpcoming ? '#818cf8' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>Has upcoming</button>
            </div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Moments</div>
              <button onClick={() => setFilterUltGroup(f => !f)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterUltGroup ? '#3a6ea5' : '#0c0c14', color: filterUltGroup ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterUltGroup ? '#3a6ea5' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>Ult group</button>
            </div>
          </div>
        )}
      </div>

      {/* Artist list */}
      <div className="stagger-list" style={{ padding: "0 16px" }}>
        {sorted.map(({ name, pastCount, pastShows, upcomingShows, upcomingSupportApps, firstShow, lastShow, avgRating, topGenre, supportCount, guestCount, festivalCount, supportApps, wantToSee }) => {
          const total = pastCount + supportCount + guestCount + festivalCount;
          const latestSupportDate = supportApps.length > 0 ? supportApps.slice().sort((a,b) => b.concert.date.localeCompare(a.concert.date))[0].concert.date : null;
          const displayDate = lastShow ? lastShow.date : latestSupportDate;
          const soonCount = upcomingShows.length + upcomingSupportApps.length;
          let costPerSongDisplay = null;
          if (sortBy === 'cost-per-song' && pastShows) {
            const nonFest = pastShows.filter(c => c.type !== 'festival');
            const songs = nonFest.reduce((s, c) => s + getSongList(c.setlist).length, 0);
            const spend = nonFest.reduce((s, c) => s + ticketTotal(c) + (c.merch || []).reduce((m, x) => m + (parseFloat(x.price) || 0), 0), 0);
            costPerSongDisplay = songs > 0 ? spend / songs : null;
          }
          return (
          <button key={name} onClick={() => setSelectedArtist(name)} style={{
            width: "100%", textAlign: "left", background: "#13131f",
            border: "1px solid #1f1f35", borderLeft: `3px solid ${wantToSee ? '#34d399' : getBorderColor(total)}`,
            borderRadius: 10, padding: "12px 14px", cursor: "pointer", marginBottom: 8,
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
              {!artistsCompact && (() => {
                const photoPath = (settings.artistPhotos || {})[name] || null;
                const photoPos = (settings.artistPhotoPos || {})[name] || null;
                return photoPath ? (
                  <PhotoImg path={photoPath} pos={photoPos} style={{ width: 40, height: 40, borderRadius: 8, flexShrink: 0 }} />
                ) : (
                  <div style={{ width: 40, height: 40, borderRadius: 8, background: "#1a1a30", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Syne', sans-serif", fontWeight: 800, color: 'var(--text-muted)', fontSize: 15 }}>{name.charAt(0).toUpperCase()}</div>
                );
              })()}
              <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, color: "#e2e0ff" }}><HighlightMatch text={name} query={search} /></span>
                {wantToSee && <span style={{ fontSize: 9, color: '#34d399', fontFamily: "'DM Mono', monospace", border: '1px solid #1e3a2e', borderRadius: 99, padding: '1px 6px', flexShrink: 0 }}>want to see</span>}
                {topGenre && (
                  <span style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", fontWeight: 600, letterSpacing: '0.05em', padding: '2px 6px', borderRadius: 99, background: '#1a1a30', color: 'var(--text-muted)', flexShrink: 0 }}>{topGenre}</span>
                )}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>
                {wantToSee ? 'not seen yet' : firstShow && lastShow && firstShow.date !== lastShow.date
                  ? `${firstShow.date.slice(0,4)} – ${lastShow.date.slice(0,4)} · last ${formatDate(lastShow.date)}`
                  : displayDate ? formatDate(displayDate) : ''}
              </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flexShrink: 0 }}>
              {!wantToSee && (
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, color: 'var(--text-muted)', lineHeight: 1 }}>{total}</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginLeft: 3 }}>time{total !== 1 ? 's' : ''}</span>
              </div>
              )}
              {(supportCount > 0 || guestCount > 0 || festivalCount > 0) && (
                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textAlign: 'right' }}>
                  {[pastCount > 0 && `${pastCount}h`, supportCount > 0 && `${supportCount}s`, guestCount > 0 && `${guestCount}g`, festivalCount > 0 && `${festivalCount}f`].filter(Boolean).join('·')}
                </div>
              )}
              {soonCount > 0 && (
                <div style={{ fontSize: 9, color: '#818cf8', fontFamily: "'DM Mono', monospace" }}>+{soonCount} soon</div>
              )}
              {costPerSongDisplay !== null && (
                <div style={{ fontSize: 10, color: '#a78bfa', fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>€{costPerSongDisplay.toFixed(2)}/song</div>
              )}
            </div>
          </button>
        ); })}
        {sorted.length === 0 && (
          <EmptyState icon="🎤" title="No artists found" detail="Try another search or filter." />
        )}
      </div>

    </div>
  );
}

// The Songs tab: every song from every setlist, aggregated across the library and
// ranked by how often it was heard live, plus a per-song page.
// * Nothing is stored per song. The whole index is rebuilt on each render by walking
// * concert.setlist and concert.supportSetlists, so a song "exists" only while it
// * appears in some setlist. Songs are keyed by name+artist, meaning a typo in one
// * setlist silently splits a song into two entries.
// * Only past shows are counted — a setlist on a future date would be a guess.
// * `onLinkSong` writes a Spotify match back to every concert containing that song
// * (see handleLinkSongSpotify in MAIN APP), not just the one being viewed.
function SongsView({ concerts, onOpen, settings, saveSettings, onLinkSong, onDetailChange = () => {}, initialSearch = null, onInitialSearchConsumed = () => {}, initialSongSelect = null, onInitialSongSelectConsumed = () => {}, onBackToOrigin = null }) {
  // ! Wishlist entries are excluded — a want-to-go show you didn't attend shouldn't
  // ! contribute songs to "heard live" counts.
  const past = concerts.filter(c => !isWish(c) && isPast(c.date));
  const [search, setSearch] = useRememberedState('SongsView.search',initialSearch || '');
  useEffect(() => { if (initialSearch) { setSearch(initialSearch); onInitialSearchConsumed(); } }, [initialSearch]);
  const [sortBy, setSortBy] = useRememberedState('SongsView.sortBy','count');
  const [sortDir, setSortDir] = useRememberedState('SongsView.sortDir','desc');
  const [compact, setCompact] = useState(!!settings.songsCompactView);
  useEffect(() => { setCompact(!!settings.songsCompactView); }, [settings.songsCompactView]);
  const [topN, setTopN] = useRememberedState('SongsView.topN',settings?.topSongsRows || 5);
  const [selectedSong, setSelectedSong] = useRememberedState('SongsView.selectedSong',null);
  const [enteredViaSong, setEnteredViaSong] = useRememberedState('SongsView.enteredViaSong',null);
  const goBackFromSong = () => {
    if (selectedSong && selectedSong === enteredViaSong && onBackToOrigin) onBackToOrigin();
    else setSelectedSong(null);
  };
  useEffect(() => { onDetailChange(selectedSong !== null); return () => onDetailChange(false); }, [selectedSong]);
  const [songMatcher, setSongMatcher] = useState(null);
  const [filterType, setFilterType] = useRememberedState('SongsView.filterType','all');
  const [filterSpotify, setFilterSpotify] = useRememberedState('SongsView.filterSpotify','all'); // 'all' | 'linked' | 'unlinked'
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showSongSort, setShowSongSort] = useState(false);
  const [showSongFilters, setShowSongFilters] = useState(false);
  const [refreshingInfo, setRefreshingInfo] = useState(false);
  const handleRefreshSongInfo = async () => {
    if (!selectedSong?.spotifyId || refreshingInfo) return;
    setRefreshingInfo(true);
    try {
      const token = await getValidSpotifyToken(settings, saveSettings);
      if (!token) return;
      const r = await fetch(`https://api.spotify.com/v1/tracks/${selectedSong.spotifyId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) {
        const t = await r.json();
        const data = {
          durationMs: t.duration_ms || null,
          popularity: typeof t.popularity === 'number' ? t.popularity : null,
          trackNumber: t.track_number || null,
          releaseDate: t.album?.release_date || undefined,
          albumName: t.album?.name || selectedSong.albumName,
          albumId: t.album?.id || selectedSong.albumId,
          albumArt: t.album?.images?.[0]?.url || selectedSong.albumArt,
        };
        onLinkSong && onLinkSong(selectedSong.name, selectedSong.artist, data);
        setSelectedSong(prev => prev ? { ...prev, ...data } : prev);
      }
    } finally {
      setRefreshingInfo(false);
    }
  };
  useBackButton(goBackFromSong, selectedSong !== null);
  const songCount = {};
  const maxRating = settings.ratingSystem || 5;
  const scopedPast = past.filter(c => matchesShowType(c,filterType));
  scopedPast.forEach(c => {
    const tally = (s, performer) => {
      const n = getSongName(s); if (!n) return;
      const cov = getSongCover(s);
      const a = (typeof cov === 'string' && cov) || performer || '';
      const k = n + '\n' + a;
      const sp = (s && typeof s === 'object') ? s : null;
      if (!songCount[k]) songCount[k] = { name: n, artist: a, count: 0, showIds: [], spotifyId: null, spotifyName: null, albumName: null, albumId: null, albumArt: null, durationMs: null, popularity: null, trackNumber: null, criedFor: false, topRated: false };
      songCount[k].count += 1;
      if(sp?.unreleasedAtShow)songCount[k].unreleasedAtShow=true;
      if(!songCount[k].showIds.includes(c.id))songCount[k].showIds.push(c.id);
      if (c.criedSong === n) songCount[k].criedFor = true;
      if (c.rating === maxRating) songCount[k].topRated = true;
      if (sp?.spotifyId && !songCount[k].spotifyId) {
        songCount[k].spotifyId = sp.spotifyId;
        songCount[k].spotifyName = sp.spotifyName || null;
        songCount[k].albumName = sp.albumName || null;
        songCount[k].albumId = sp.albumId || null;
        songCount[k].albumArt = sp.albumArt || null;
        songCount[k].durationMs = sp.durationMs || null;
        songCount[k].popularity = typeof sp.popularity === 'number' ? sp.popularity : null;
        songCount[k].trackNumber = sp.trackNumber || null;
      }
    };
    getSongList(c.setlist).forEach(s => tally(s, c.artist));
    Object.entries(c.supportSetlists || {}).forEach(([an, songs]) => getSongList(songs).forEach(s => tally(s, an)));
  });
  const songEntries = Object.values(songCount);
  useEffect(() => {
    if (!initialSongSelect) return;
    const match = songEntries.find(e => e.name === initialSongSelect.name && e.artist === initialSongSelect.artist);
    if (match) { setSelectedSong(match); setEnteredViaSong(match); }
    onInitialSongSelectConsumed();
  }, [initialSongSelect]);
  const totalUnique = songEntries.length;
  const totalHeard = songEntries.reduce((a, e) => a + e.count, 0);
  const linkedCount = songEntries.filter(e => e.spotifyId).length;

  const rank = e => (e.criedFor ? 2 : 0) + (e.topRated ? 1 : 0);
  const byCount = [...songEntries].sort((a, b) => (rank(b) - rank(a)) || (b.count - a.count));
  const topSet = topN ? new Set(byCount.slice(0, topN)) : null;
  const filtered = songEntries
    .filter(e => (!search && filterSpotify === 'all' && topSet ? topSet.has(e) : true)
      && (!search || e.name.toLowerCase().includes(search.toLowerCase()) || e.artist.toLowerCase().includes(search.toLowerCase()))
      && matchesSongLinkFilter(e,filterSpotify))
    .sort((a, b) => { const dir = sortDir === 'asc' ? -1 : 1; return sortBy === 'count' ? (dir * ((rank(b) - rank(a)) || (b.count - a.count))) : (-dir * (a.name.localeCompare(b.name) || a.artist.localeCompare(b.artist))); });

  const visibleTotals = visibleSongTotals(songEntries);
  const renderSongMatcher = () => (songMatcher && (
        <SpotifyMatcher
          artist={songMatcher.artist}
          concerts={concerts}
          songs={[{ name: songMatcher.name, spotifyId: songMatcher.spotifyId, spotifyName: songMatcher.spotifyName, albumName: songMatcher.albumName, albumId: songMatcher.albumId, albumArt: songMatcher.albumArt, durationMs: songMatcher.durationMs, popularity: songMatcher.popularity, trackNumber: songMatcher.trackNumber }]}
          settings={settings}
          saveSettings={saveSettings || (() => {})}
          onSave={([updated]) => {
            if (updated?.spotifyId && onLinkSong) {
              const data = { spotifyId: updated.spotifyId, spotifyName: updated.spotifyName, albumName: updated.albumName, albumId: updated.albumId, albumArt: updated.albumArt, durationMs: updated.durationMs, popularity: updated.popularity, trackNumber: updated.trackNumber, releaseDate:updated.releaseDate }
              onLinkSong(songMatcher.name, songMatcher.artist, data)
              setSelectedSong(prev => prev ? { ...prev, ...data } : prev)
            }
            setSongMatcher(null)
          }}
          onClose={() => setSongMatcher(null)}
        />
      ));
  const [displaySong, songExiting] = useExitingValue(selectedSong);
  if (displaySong) {
    const selectedSong = displaySong;
    const matchSong = (s, performer) => {
      if (getSongName(s) !== selectedSong.name) return false;
      const cov = getSongCover(s);
      return ((typeof cov === 'string' && cov) || performer || '') === selectedSong.artist;
    };
    const appearances = scopedPast.flatMap(c => {
      const result = [];
      const mainMatches = getSongList(c.setlist).filter(s => matchSong(s, c.artist));
      mainMatches.forEach(s => result.push({ concert: c, artist: c.artist, info: [getSongInfo(s),s?.medleyTitle ? `Part of ${s.medleyTitle}` : null,releaseNote(s)].filter(Boolean).join(' · '), cover: getSongCover(s), isSupport: false }));
      Object.entries(c.supportSetlists || {}).forEach(([artistName, songs]) => {
        const matches = getSongList(songs).filter(x => matchSong(x, artistName));
        matches.forEach(s => result.push({ concert: c, artist: artistName, info: [getSongInfo(s),s?.medleyTitle ? `Part of ${s.medleyTitle}` : null,releaseNote(s)].filter(Boolean).join(' · '), cover: getSongCover(s), isSupport: true }));
      });
      const perConcertCount = {};
      result.forEach(r => { perConcertCount[r.concert.id] = (perConcertCount[r.concert.id] || 0) + 1; });
      let seen = {};
      result.forEach(r => {
        seen[r.concert.id] = (seen[r.concert.id] || 0) + 1;
        r.occurrenceIndex = seen[r.concert.id];
        r.occurrenceTotal = perConcertCount[r.concert.id];
      });
      return result;
    }).sort((a, b) => b.concert.date.localeCompare(a.concert.date));
    const duration = formatDuration(selectedSong.durationMs);
    return (
      <div className={songExiting ? "slide-out-detail" : "slide-in-detail"} key={`${selectedSong.name}\n${selectedSong.artist}`} style={{ padding: '0 0 100px' }}>
        {selectedSong.albumArt ? (
          <div style={{ height: 260, position: 'relative', overflow: 'hidden' }}>
            <img src={selectedSong.albumArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.85) 100%)' }} />
            <button onClick={goBackFromSong} style={{ position: 'absolute', top: 'calc(14px + env(safe-area-inset-top, 0px))', left: 16, background: 'none', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer', zIndex: 2, textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>←</button>
            <div style={{ position: 'absolute', bottom: 14, left: 16, right: 16, zIndex: 2 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 20, fontWeight: 800, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.5)', lineHeight: 1.1 }}>{selectedSong.name}</div>
              <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: '#fff', opacity: 0.9, marginTop: 4, textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>{[selectedSong.artist, duration].filter(Boolean).join(' · ')}</div>
              {selectedSong.albumName && selectedSong.albumId && (
                <a href={`https://open.spotify.com/album/${selectedSong.albumId}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'block', fontSize: 10, color: '#fff', opacity: 0.85, fontFamily: "'DM Mono', monospace", marginTop: 4, textDecoration: 'none', textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                  {selectedSong.trackNumber ? `Track ${selectedSong.trackNumber} · ` : ''}{selectedSong.albumName} ↗
                </a>
              )}
              {selectedSong.spotifyId && (
                <a href={`https://open.spotify.com/track/${selectedSong.spotifyId}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4, color: '#3dd968', fontSize: 10, fontFamily: "'DM Mono', monospace", textDecoration: 'none' }}>
                  ▶ Listen on Spotify
                </a>
              )}
            </div>
          </div>
        ) : (
          <div style={{ padding: '16px 16px 14px', paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))', borderBottom: '1px solid #1f1f35', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <button onClick={goBackFromSong} style={{ background: 'none', border: 'none', color: '#a78bfa', fontSize: 18, cursor: 'pointer', padding: 0, lineHeight: '18px' }}>←</button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: '#e2e0ff', lineHeight: 1 }}>{selectedSong.name}</div>
              <DetailSubtitle lines={[[selectedSong.artist, duration]]} />
              {selectedSong.spotifyId && !selectedSong.durationMs && (
                <button onClick={handleRefreshSongInfo} disabled={refreshingInfo}
                  style={{ display: 'block', background: 'none', border: 'none', padding: '4px 0 0', color: 'var(--text-muted)', fontSize: 10, fontFamily: "'DM Mono', monospace", cursor: refreshingInfo ? 'default' : 'pointer', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                  {refreshingInfo ? 'fetching…' : 'fetch duration & track info'}
                </button>
              )}
              {!selectedSong.spotifyId && settings.spotifyAccessToken && (
                <button onClick={() => setSongMatcher(selectedSong)}
                  style={{ background: 'none', border: 'none', padding: '4px 0 0', color: '#1DB954', fontSize: 10, fontFamily: "'DM Mono', monospace", cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 2, display: 'block' }}>
                  Link to Spotify →
                </button>
              )}
            </div>
          </div>
        )}
        {renderSongMatcher()}
        {/* Stat tiles: times live, cried, popularity */}
        {(() => {
          const criedCount = appearances.filter(a => a.concert.criedSong === selectedSong.name).length;
          const tileCount = 1 + (criedCount > 0 ? 1 : 0) + (typeof selectedSong.popularity === 'number' ? 1 : 0);
          return (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tileCount}, 1fr)`, gap: 6, padding: '12px 16px 0' }}>
              <div style={{ background: '#13131f', borderRadius: 10, padding: '8px 4px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>{appearances.length}×</div>
                <div style={{ fontSize: 7.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>live</div>
              </div>
              {criedCount > 0 && (
                <div style={{ background: '#13131f', borderRadius: 10, padding: '8px 4px', textAlign: 'center' }}>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 800, color: '#3a6ea5', lineHeight: 1 }}>💧{criedCount}×</div>
                  <div style={{ fontSize: 7.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>cried</div>
                </div>
              )}
              {typeof selectedSong.popularity === 'number' && (
                <div style={{ background: '#13131f', borderRadius: 10, padding: '8px 4px', textAlign: 'center' }}>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 800, color: '#1DB954', lineHeight: 1 }}>{selectedSong.popularity}</div>
                  <div style={{ fontSize: 7.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>popularity</div>
                </div>
              )}
            </div>
          );
        })()}
        <div style={{ padding: '14px 16px' }}>
          {appearances.map(({ concert: c, artist, info, cover, isSupport, occurrenceIndex, occurrenceTotal }) => {
            const online = isOnline(c);
            return (
            <button key={`${c.id}-${artist}-${occurrenceIndex}`} onClick={() => onOpen(c)} style={{
              width: '100%', textAlign: 'left', background: '#0e0e1a', border: '1px solid #1f1f35',
              borderLeft: `3px solid ${online ? ONLINE_COLOR : isSupport ? '#3d3564' : '#a78bfa'}`,
              borderRadius: 10, padding: '11px 14px', cursor: 'pointer', marginBottom: 6, display: 'flex', flexDirection: 'column', gap: 2
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: '#e2e0ff', fontWeight: 500 }}>{formatDate(c.date)}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {occurrenceTotal > 1 && <span style={{ fontSize: 9, color: '#34d399', fontFamily: "'DM Mono', monospace", padding: '1px 5px', background: '#0a1a12', borderRadius: 99 }}>{occurrenceIndex}/{occurrenceTotal} this show</span>}
                  {isSupport && <span style={{ fontSize: 9, color: '#a78bfa', fontFamily: "'DM Mono', monospace", padding: '1px 5px', background: '#1a1a30', borderRadius: 99 }}>support</span>}
                </div>
              </div>
              <div style={{ fontSize: 12, color: '#c4c2f0', fontWeight: 600 }}>{artist}{cover ? <span style={{ color: '#fb923c', fontWeight: 400 }}> · cover</span> : null}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{online ? formatOnlineLocation(c) : <>{c.venue}{c.room ? ` · ${c.room}` : ''} · {c.city}</>}</div>
              {info && <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{info}</div>}
            </button>
          )})}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '0 0 100px' }}>
      {/* Overview: headline stat + subtitle, matching Venues */}
      {(() => {
        const totalArtists = visibleTotals.artists;
        return (
          <div style={{ padding: '14px 16px 0' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 34, fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}><CountUp value={visibleTotals.songs} id="songs-total" /></span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>songs heard</span>
            </div>
            {(visibleTotals.shows > 0 || totalArtists > 0) && (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>
                across {visibleTotals.shows} show{visibleTotals.shows !== 1 ? 's' : ''}{totalArtists > 0 ? `, ${totalArtists} artist${totalArtists !== 1 ? 's' : ''}` : ''}
              </div>
            )}
          </div>
        );
      })()}
      {/* Type pills */}
      <div style={{ padding: '10px 16px 0', display: 'flex', gap: 6 }}>
        {[['all','All'],['concerts','Shows'],['festivals','Fest']].map(([id,label]) => (
          <button key={id} onClick={() => setFilterType(id)} style={{ background:filterType===id?'#a78bfa':'none', border:`1px solid ${filterType===id?'#a78bfa':'#1f1f35'}`, borderRadius:99, padding:'5px 11px', cursor:'pointer', color:filterType===id?'#0c0c14':'#6b6a8f', fontSize:12, fontFamily:"'DM Mono', monospace", fontWeight:filterType===id?700:400, flexShrink:0 }}>{label}</button>
        ))}
      </div>
      {/* Search + sort + filters */}
      <div style={{ padding: '8px 16px 12px', display: 'flex', gap: 8, alignItems: 'center' }}>
        <input aria-label="Search songs..."
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search songs..."
          style={{ flex: 1, minWidth: 0, background: '#0c0c14', border: '1px solid #1f1f35', borderRadius: 8, color: '#c4c2f0', padding: '7px 11px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, boxSizing: 'border-box' }}
        />
        <button onClick={() => { setShowSongSort(s => !s); setShowSongFilters(false); }} style={{ background: showSongSort || sortBy !== 'count' || topN !== null ? '#1a1a30' : 'none', border: `1px solid ${showSongSort || sortBy !== 'count' || topN !== null ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: sortBy !== 'count' || topN !== null ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: sortBy !== 'count' || topN !== null ? 700 : 400, flexShrink: 0 }}>
          Sort{sortBy !== 'count' || topN !== null ? ' ↕' : ''}
        </button>
        <button onClick={() => { setShowSongFilters(f => !f); setShowSongSort(false); }} style={{ background: showSongFilters || filterSpotify !== 'all' ? '#1a1a30' : 'none', border: `1px solid ${showSongFilters || filterSpotify !== 'all' ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: filterSpotify !== 'all' ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: filterSpotify !== 'all' ? 700 : 400, flexShrink: 0 }}>
          {filterSpotify === 'all' ? 'Filters' : filterSpotify === 'linked' ? 'Linked' : filterSpotify === 'unreleased' ? 'Unreleased' : 'Unlinked'}
        </button>
        <button onClick={() => saveSettings({ ...settings, songsCompactView: !compact })} style={{ background: compact ? '#1a1a30' : 'none', border: `1px solid ${compact ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: compact ? '#a78bfa' : '#6b6a8f', fontSize: 13, flexShrink: 0, lineHeight: 1 }} title={compact ? 'Switch to expanded view' : 'Switch to compact view'}>
          {compact ? '▤' : '☰'}
        </button>
      </div>
      {showSongSort && (
        <div style={{ margin: '0 16px 8px', background: '#13131f', border: '1px solid #1f1f35', borderRadius: 10, padding: '10px 12px' }}>
          {(sortBy !== 'count' || topN !== null) && <button onClick={() => { setSortBy('count'); setTopN(null); }} style={{ marginBottom: 8, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Sort by</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {[{id:'count',label:'Most heard'},{id:'alpha',label:'A–Z'}].map(o => (
              <button key={o.id} onClick={() => setSortBy(o.id)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: sortBy===o.id ? '#a78bfa' : '#0c0c14', color: sortBy===o.id ? '#0c0c14' : '#6b6a8f', border: `1px solid ${sortBy===o.id ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace", fontWeight: sortBy===o.id ? 700 : 400 }}>{o.label}</button>
            ))}
            <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} title="Flip direction" style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: '#0c0c14', color: '#a78bfa', border: '1px solid #2e2e50', fontFamily: "'DM Mono', monospace" }}>
              {sortDir === 'asc' ? '↑ asc' : '↓ desc'}
            </button>
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Show</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[{v:null,label:'All'},{v:5,label:'Top 5'},{v:10,label:'Top 10'},{v:20,label:'Top 20'}].map(o => (
              <button key={o.label} onClick={() => setTopN(o.v)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: topN===o.v ? '#3d3564' : '#0c0c14', color: topN===o.v ? '#c4c2f0' : '#6b6a8f', border: `1px solid ${topN===o.v ? '#6d5fa8' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace", fontWeight: topN===o.v ? 700 : 400 }}>{o.label}</button>
            ))}
          </div>
        </div>
      )}
      {showSongFilters && (
        <div style={{ margin: '0 16px 8px', background: '#13131f', border: '1px solid #1f1f35', borderRadius: 10, padding: '10px 12px' }}>
          {filterSpotify !== 'all' && <button onClick={() => setFilterSpotify('all')} style={{ marginBottom: 8, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[['all','All'],['linked','Linked'],['unlinked','Unlinked'],['unreleased','Unreleased']].map(([id, label]) => (
              <button key={id} onClick={() => setFilterSpotify(id)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterSpotify===id ? '#a78bfa' : '#0c0c14', color: filterSpotify===id ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterSpotify===id ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace", fontWeight: filterSpotify===id ? 700 : 400 }}>{label}</button>
            ))}
          </div>
        </div>
      )}
      <div style={{ padding: '0 16px' }}>
        {totalUnique === 0 ? (
          <div style={{ textAlign: 'center', color: '#2e2e4a', padding: '40px 0', fontSize: 13, fontFamily: "'DM Mono', monospace" }}>log setlists on your shows to see songs here</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon="🎵" title="No songs found" detail="Add setlists to shows and songs will collect here." />
        ) : filtered.map((e, i) => (<div key={e.name+'\n'+e.artist}>
          <button key={`${e.name}\n${e.artist}`} onClick={() => setSelectedSong({ name: e.name, artist: e.artist, spotifyId: e.spotifyId || null, spotifyName: e.spotifyName || null, albumName: e.albumName || null, albumId: e.albumId || null, albumArt: e.albumArt || null, durationMs: e.durationMs || null, popularity: typeof e.popularity === 'number' ? e.popularity : null, trackNumber: e.trackNumber || null })} style={{
            width: '100%', textAlign: 'left', background: '#13131f', border: '1px solid #1f1f35',
            borderLeft: `3px solid ${e.count >= 5 ? '#a78bfa' : e.count >= 3 ? '#6d5fa8' : e.count >= 2 ? '#3d3564' : '#2e2e4a'}`,
            borderRadius: compact ? 8 : 10, padding: compact ? '7px 12px' : '11px 14px', cursor: 'pointer', marginBottom: compact ? 4 : 6,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              {!compact && (sortBy === 'count' && i < 3 ? (
                <span style={{
                  width: 18, height: 18, borderRadius: '50%', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  background: ['#facc15', '#cbd5e1', '#d97706'][i], color: '#0c0c14', fontSize: 10, fontWeight: 800, fontFamily: "'DM Mono', monospace",
                }}>{i + 1}</span>
              ) : (
                <span style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: "'DM Mono', monospace", width: 20, textAlign: 'right', flexShrink: 0 }}>
                  {sortBy === 'count' ? `#${i+1}` : null}
                </span>
              ))}
              {!compact && e.albumArt
                ? <img src={e.albumArt} alt="" style={{ width: 34, height: 34, borderRadius: 4, flexShrink: 0, objectFit: 'cover' }} />
                : null}
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ color: '#c4c2f0', fontSize: compact ? 12 : 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><HighlightMatch text={e.name} query={search} /></span>
                  {e.unreleasedAtShow && <span style={{color:'#fbbf24',fontSize:9,flexShrink:0}}>Unreleased at show</span>}
                  {e.spotifyId && !e.albumArt && <span title="Linked to Spotify" style={{ color: '#1DB954', fontSize: 9, flexShrink: 0, lineHeight: 1 }}>●</span>}
                </span>
                {!compact && <span style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: "'DM Mono', monospace", display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.artist}</span>}
              </span>
            </div>
            <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>{e.count}×</span>
          </button>
          {!e.spotifyId&&<button type="button" disabled={!settings.spotifyAccessToken} title={!settings.spotifyAccessToken ? 'Connect Spotify in Settings first' : 'Link this song'} onClick={()=>setSongMatcher(e)} style={{background:'none',border:0,color:'#1DB954',cursor:'pointer',padding:'4px 12px 10px',minHeight:44,fontSize:12}}>{settings.spotifyAccessToken ? 'Link to Spotify →' : 'Connect Spotify in Settings to link'}</button>}
          </div>
        ))}
      </div>
      {renderSongMatcher()}
    </div>
  );
}

// Denser alternative to ConcertCard, used inside detail pages (artist, venue, song,
// friend) where the surrounding page already supplies the context. `showArtist` is
// false on an artist's own page, where repeating the name on every row is noise.
function ArtistShowRow({ concert, onOpen, showArtist = true }) {
  const past = isPast(concert.date);
  const isFestival = concert.type === "festival";
  const online = isOnline(concert);
  return (
    <button onClick={() => onOpen(concert)} style={{
      width: "100%", textAlign: "left",
      background: isFestival ? "#0e0e16" : past ? "#0e0e1a" : "#13131f",
      border: `1px solid ${isFestival ? "#2a1f35" : "#1f1f35"}`,
      borderLeft: `3px solid ${online ? ONLINE_COLOR : isFestival ? "#f472b6" : "#2e2e4a"}`,
      borderRadius: 10, padding: "11px 14px",
      cursor: "pointer", marginBottom: 6, display: "flex", alignItems: "center", gap: 12
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
          {isFestival && <span style={{ fontSize: 9, fontFamily: "'DM Mono', monospace", fontWeight: 600, padding: "1px 5px", borderRadius: 99, background: "#1a1030", color: "#f472b6" }}>FEST</span>}
          {showArtist && <span style={{ fontSize: 13, color: "#e2e0ff", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{concert.artist}</span>}
          <span style={{ fontSize: 13, color: showArtist ? "#6b6a8f" : "#e2e0ff", fontWeight: showArtist ? 500 : 500, flexShrink: 0 }}>{showArtist ? `· ${formatDate(concert.date)}` : formatDate(concert.date)}</span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>
          {online ? formatOnlineLocation(concert) : <>{concert.venue}{concert.room ? ` · ${concert.room}` : ""} · {concert.city}</>}
        </div>
        {concert.tour && <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{concert.tour}</div>}
        {getFriends(concert).length > 0 && <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>w. {getFriends(concert).join(", ")}</div>}
        {concert.rating && <div style={{ fontSize: 11, color: "#a78bfa", marginTop: 3 }}>{"★".repeat(Math.min(concert.rating, 10))}</div>}
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        {ticketTotal(concert) > 0 && <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>€{ticketTotal(concert).toFixed(2)}</div>}
        {!past && <div style={{ fontSize: 9, color: "#a78bfa", fontFamily: "'DM Mono', monospace" }}>upcoming</div>}
      </div>
    </button>
  );
}

// "Memories": a three-column grid of every past show that has a photo, newest
// first. Read-only — tapping a tile opens that show's ConcertDetail.
function PhotoWallView({ concerts, onOpen, onBack }) {
  const withPhotos = concerts
    .filter(c => c.photo && !isWish(c) && isPast(c.date))
    .sort((a, b) => b.date.localeCompare(a.date));
  useBackButton(onBack, true);
  const [headerElevated, setHeaderElevated] = useState(false);
  useEffect(() => {
    const el = document.getElementById('content-scroll');
    if (!el) return;
    const onScroll = () => setHeaderElevated(el.scrollTop > 4);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div style={{ padding: "0 0 100px" }}>
      <div className={`glass-header${headerElevated ? ' header-elevated' : ''}`} style={{ position: "sticky", top: 0, borderBottom: "1px solid #1f1f35", padding: "16px 16px", display: "flex", alignItems: "center", gap: 12, zIndex: 10 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "#a78bfa", fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1 }}>←</button>
        <div>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "#e2e0ff" }}>Memories</div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{withPhotos.length} photo{withPhotos.length === 1 ? "" : "s"}</div>
        </div>
      </div>
      {withPhotos.length === 0 ? (
        <EmptyState icon="📷" title="No photos yet" detail="Add a photo to a show and it'll show up here." />
      ) : (
        <div className="stagger-list" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 3, padding: "10px 10px 0" }}>
          {withPhotos.map(c => (
            <button key={c.id} onClick={() => onOpen(c)} title={`${c.artist} · ${formatDate(c.date)}`} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", position: "relative", display: "block" }}>
              <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: "100%", aspectRatio: "1", borderRadius: 4 }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


// The Venues tab: every venue name in the library, plus a per-venue page with a
// Leaflet map, visit history and practical notes (parking, transit).
// * Venues are name-derived like artists and friends. Extra per-venue data —
// * lat/lng, parking, transit, want-to-visit — lives in settings.venueInfo keyed
// * by venue name, and coordinates are filled in lazily by maybeGeocodeVenue in
// * MAIN APP the first time a show at that venue is saved.
// * settings.savedVenues is a separate list: venues the user pre-registered for
// * autocomplete, which may not have any shows attached yet.
function VenuesView({ concerts, onOpen, settings, onDiscover, onUpdateSetting = () => {}, onNavigate = () => {}, onDetailChange = () => {}, initialSelectedVenue = null, onInitialVenueConsumed = () => {}, onBackToOrigin = null }) {
  const [selectedVenue, setSelectedVenue] = useRememberedState('VenuesView.selectedVenue',initialSelectedVenue);
  const [headerElevated, setHeaderElevated] = useState(false);
  useEffect(() => {
    const el = document.getElementById('content-scroll');
    if (!el) return;
    const onScroll = () => setHeaderElevated(el.scrollTop > 4);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [selectedVenue]);
  const [enteredViaVenue,setEnteredViaVenue] = useRememberedState('VenuesView.enteredViaVenue',initialSelectedVenue);
  useEffect(()=>{if(initialSelectedVenue)setEnteredViaVenue(initialSelectedVenue)},[initialSelectedVenue]);
  useEffect(() => { if (initialSelectedVenue) { setSelectedVenue(initialSelectedVenue); onInitialVenueConsumed(); } }, [initialSelectedVenue]);
  const [venueDetailTab, setVenueDetailTab] = useRememberedState('VenuesView.venueDetailTab','overview');
  useChangedValue(() => { setVenueDetailTab('overview'); }, selectedVenue);
  const [venueShowsSort, setVenueShowsSort] = useRememberedState('VenuesView.venueShowsSort','date');
  const goBackFromVenue = () => {
    if (selectedVenue && selectedVenue === enteredViaVenue && onBackToOrigin) onBackToOrigin();
    else setSelectedVenue(null);
  };
  const [search, setSearch] = useRememberedState('VenuesView.search','');
  const [sortBy, setSortBy] = useRememberedState('VenuesView.sortBy','most-visited');
  const [sortDir, setSortDir] = useRememberedState('VenuesView.sortDir','desc');
  const [compact, setCompact] = useState(!!settings.venuesCompactView);
  useEffect(() => { setCompact(!!settings.venuesCompactView); }, [settings.venuesCompactView]);
  const [showSort, setShowSort] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filterCountry, setFilterCountry] = useRememberedState('VenuesView.filterCountry','all');
  const [filterWantToGo, setFilterWantToGo] = useRememberedState('VenuesView.filterWantToGo',false);
  const [filterMinVisited, setFilterMinVisited] = useRememberedState('VenuesView.filterMinVisited',0);
  const [filterType, setFilterType] = useRememberedState('VenuesView.filterType','all');
  const [showVenuePast, setShowVenuePast] = useState(false);
  const [showVenueUpcoming, setShowVenueUpcoming] = useState(false);
  const [editingVenueInfo, setEditingVenueInfo] = useState(false);
  const [venueEditInput, setVenueEditInput] = useState({ url: '', parking: '', transit: '', rooms: [], tags: [] });
  const [newRoomInput, setNewRoomInput] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [showVenuesMap, setShowVenuesMap] = useState(true);
  const [openVenueInfoPopup, setOpenVenueInfoPopup] = useState(null);
  const [showAddVenueForm, setShowAddVenueForm] = useState(false);
  const [addVenueInput, setAddVenueInput] = useState({ name: '', city: '', country: '' });
  const [addVenueSaving, setAddVenueSaving] = useState(false);
  const [addVenueError, setAddVenueError] = useState(null);
  useEffect(() => { setShowVenuePast(false); setShowVenueUpcoming(false); setEditingVenueInfo(false); setOpenVenueInfoPopup(null); }, [selectedVenue]);
  useEffect(() => { onDetailChange(selectedVenue !== null); return () => onDetailChange(false); }, [selectedVenue]);

  useBackButton(goBackFromVenue, selectedVenue !== null);

  // Build venue map — online/streamed shows are excluded: the "venue" field on
  // those just describes where the artist performed from, not anywhere you
  // actually went, so they shouldn't count as a visited (or upcoming) place.
  const venueMap = {};
  concerts.filter(c => !isWish(c) && c.venue && !isOnline(c)).forEach(c => {
    const key = c.venue.trim();
    if (!venueMap[key]) venueMap[key] = [];
    venueMap[key].push(c);
  });

  const venueEntries = Object.entries(venueMap).map(([name, shows]) => {
    const past = shows.filter(c => isPast(c.date));
    const upcoming = shows.filter(c => !isPast(c.date));
    const rated = past.filter(c => c.rating);
    const avgRating = rated.length ? rated.reduce((s, c) => s + c.rating, 0) / rated.length : null;
    const priced = past.filter(c => ticketTotal(c) > 0);
    const avgTicket = priced.length ? priced.reduce((s, c) => s + ticketTotal(c), 0) / priced.length : null;
    const city = shows[0]?.city || null;
    const country = shows[0]?.country || null;
    const lastVisit = past.sort((a,b) => b.date.localeCompare(a.date))[0] || null;
    const photos = past.filter(c => c.photo);
    const mapShape = shows.length > 0 && shows.every(c => c.type === 'festival') ? 'diamond' : 'pin';
    const isFest = shows.length > 0 && shows.every(c => c.type === 'festival');
    const vIcon = venueTypeIcon(shows[0]?.venueSize, isFest);
    return { name, shows, past, upcoming, pastCount: past.length, avgRating, avgTicket, city, country, lastVisit, photos, mapShape, vIcon };
  });

  // Venues you haven't logged a show at yet, but want to — kept separate from
  // real (attended) venues so they never get counted in stats/spend.
  const existingNames = new Set(venueEntries.map(v => v.name.toLowerCase()));
  const wantToVisitVenues = (settings.wantToVisitVenues || []).filter(w => !existingNames.has(w.name.toLowerCase()));
  wantToVisitVenues.forEach(w => {
    venueEntries.push({
      name: w.name, shows: [], past: [], upcoming: [], pastCount: 0, avgRating: null, avgTicket: null,
      city: w.city || null, country: w.country || null, lastVisit: null, photos: [], mapShape: 'pin', wantToVisit: true,
    });
  });

  const allVenueCountries = [...new Set(venueEntries.map(v => v.country).filter(Boolean))].sort();
  const activeFilterCount = [filterCountry !== 'all', filterWantToGo, filterMinVisited > 0].filter(Boolean).length;
  const sorted = venueEntries
    .filter(v => !search || v.name.toLowerCase().includes(search.toLowerCase()))
    .filter(v => filterType === 'all' || (filterType === 'concerts' ? v.past.some(c => c.type !== 'festival') : v.past.some(c => c.type === 'festival')))
    .filter(v => filterCountry === 'all' || v.country === filterCountry)
    .filter(v => !filterWantToGo || v.wantToVisit)
    .filter(v => filterMinVisited === 0 || v.pastCount >= filterMinVisited)
    .sort((a, b) => {
      const dir = sortDir === 'asc' ? -1 : 1;
      if (sortBy === 'most-visited') return dir * (b.pastCount - a.pastCount) || a.name.localeCompare(b.name);
      if (sortBy === 'alpha') return -dir * a.name.localeCompare(b.name);
      if (sortBy === 'recent') return dir * ((b.lastVisit?.date || '').localeCompare(a.lastVisit?.date || ''));
      if (sortBy === 'rating') return dir * ((b.avgRating || 0) - (a.avgRating || 0)) || b.pastCount - a.pastCount;
      return 0;
    });

  const [displayVenue, venueExiting] = useExitingValue(selectedVenue);
  if (displayVenue) {
    const selectedVenue = displayVenue;
    const v = venueEntries.find(x => x.name === selectedVenue);
    if (!v) return null;
    const allShows = v.shows.sort((a,b) => b.date.localeCompare(a.date));
    const totalSpent = v.past.reduce((s, c) => s + ticketTotal(c) + (c.merch || []).reduce((m, x) => m + (parseFloat(x.price) || 0), 0), 0);
    const concertShows = v.past.filter(c => c.type !== 'festival');
    const festivalShows = v.past.filter(c => c.type === 'festival');
    const artists = [...new Set(concertShows.map(c => c.artist))];
    const festivalActs = [...new Set(festivalShows.flatMap(c => (c.acts || []).map(a => a.name)))];
    const friendCount = {};
    v.past.forEach(c => getFriends(c).forEach(f => { friendCount[f] = (friendCount[f] || 0) + 1; }));
    const topFriend = Object.entries(friendCount).sort((a,b) => b[1]-a[1])[0] || null;
    const rooms = [...new Set(v.past.filter(c => c.room).map(c => c.room))];
    return (
      <div className={venueExiting ? "slide-out-detail" : "slide-in-detail"} key={selectedVenue} style={{ padding: '0 0 100px' }}>
        {/* Sticky header, matching the show detail page */}
        <div className={`glass-header${headerElevated ? ' header-elevated' : ''}`} style={{ position: 'sticky', top: 0, borderBottom: '1px solid #1e3028', padding: '16px 16px', paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))', display: 'flex', alignItems: 'center', gap: 12, zIndex: 10 }}>
          <button onClick={goBackFromVenue} style={{ background: 'none', border: 'none', color: '#a78bfa', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>←</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: '#e2e0ff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedVenue}</div>
            <DetailSubtitle lines={[
              [v.city, v.country],
              [`${v.pastCount}× visited`, v.upcoming.length > 0 ? `${v.upcoming.length} upcoming` : null],
            ]} />
          </div>
        </div>

        {/* Tabs */}
        <nav aria-label="Venue sections" style={{display:'flex',margin:'4px 16px 0',borderBottom:'1px solid #29263d',gap:4}}>
          {[['overview','Overview'],['gallery','Gallery'],['shows','Shows'],['upnext','Up next']].filter(([id])=>id!=='gallery'||v.photos.length>0).map(([id,label])=>(
            <button type="button" key={id} aria-current={venueDetailTab===id?'page':undefined} onClick={()=>setVenueDetailTab(id)} style={{flex:1,minWidth:0,minHeight:46,padding:'12px 4px 10px',border:0,borderBottom:venueDetailTab===id?'2px solid var(--accent)':'2px solid transparent',marginBottom:-1,borderRadius:0,background:'transparent',color:venueDetailTab===id?'var(--accent)':'#9491b8',fontFamily:"'DM Sans', sans-serif",fontSize:13,fontWeight:venueDetailTab===id?600:400,cursor:'pointer',whiteSpace:'nowrap'}}>{label}</button>
          ))}
        </nav>

        {/* Hero: maps / website / parking / transit / edit */}
        {venueDetailTab === 'upnext' && onDiscover && <div style={{padding:'0 16px'}}><UpcomingDiscovery standalone title="Up next" defaultOpen key={selectedVenue} concerts={concerts} onChoose={onDiscover} initialVenue={selectedVenue} initialCity={v.city} initialCountry={v.country} /></div>}
        {venueDetailTab === 'overview' && <div style={{ padding: '14px 16px 0' }}>
          {(() => {
            const vInfo = (settings.venueInfo || {})[selectedVenue] || {};
            const savedWebsiteUrl = vInfo.url || (settings.venueUrls || {})[selectedVenue] || "";
            const websiteUrl = safeExternalUrl(savedWebsiteUrl);
            const mapsQuery = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([selectedVenue, q, v.city, v.country].filter(Boolean).join(' '))}`;
            const iconStroke = { stroke: '#9d9bc0', strokeWidth: 1.6, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
            const ICONS = {
              pin: <svg width="12" height="12" viewBox="0 0 24 24" {...iconStroke}><path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>,
              link: <svg width="12" height="12" viewBox="0 0 24 24" {...iconStroke}><path d="M9 17H7a5 5 0 0 1 0-10h2M15 7h2a5 5 0 0 1 0 10h-2M8 12h8"/></svg>,
              car: <svg width="12" height="12" viewBox="0 0 24 24" {...iconStroke}><path d="M5 17h14M5 17a1.5 1.5 0 0 1-1.5-1.5V13l1.7-4.5A2 2 0 0 1 7.1 7h9.8a2 2 0 0 1 1.9 1.5L20.5 13v2.5A1.5 1.5 0 0 1 19 17"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/></svg>,
              transit: <svg width="12" height="12" viewBox="0 0 24 24" {...iconStroke}><rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 12h16M8 17v2M16 17v2"/><circle cx="8" cy="8.5" r="0.5"/><circle cx="16" cy="8.5" r="0.5"/></svg>,
              info: <svg width="11" height="11" viewBox="0 0 24 24" {...iconStroke}><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 8v.01"/></svg>,
              edit: <svg width="12" height="12" viewBox="0 0 24 24" {...iconStroke}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>,
            };
            const chipStyle = { display: 'inline-flex', alignItems: 'center', gap: 5, background: '#13131f', border: '1px solid #1f1f35', borderRadius: 99, padding: '5px 10px', color: '#9d9bc0', fontSize: 10, fontFamily: "'DM Mono', monospace", textDecoration: 'none', cursor: 'pointer' };
            // A chip for an optional field: icon + label, an (i) that reveals the raw
            // text you typed, and a separate pin that opens Maps for that spot.
            const InfoChip = ({ id, icon, label, text }) => (
              <button onClick={() => setOpenVenueInfoPopup(p => p === id ? null : id)} style={{ ...chipStyle, flexShrink: 0 }} aria-label={`${label} info`}>
                {icon} {label}
              </button>
            );
            return (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 2 }}>
                  <a href={mapsQuery()} target="_blank" rel="noopener noreferrer" style={{ ...chipStyle, flexShrink: 0 }}>{ICONS.pin} Maps</a>
                  {websiteUrl && <a href={websiteUrl} target="_blank" rel="noopener noreferrer" style={{ ...chipStyle, flexShrink: 0 }}>{ICONS.link} Website</a>}
                  {vInfo.parking && settings.showVenueParking !== false && <InfoChip id="parking" icon={ICONS.car} label="Parking" text={vInfo.parking} />}
                  {vInfo.transit && settings.showVenueTransit !== false && <InfoChip id="transit" icon={ICONS.transit} label="Transit" text={vInfo.transit} />}
                  <button onClick={() => {
                    setVenueEditInput({ url: savedWebsiteUrl, parking: vInfo.parking || '', transit: vInfo.transit || '', rooms: vInfo.rooms && vInfo.rooms.length > 0 ? vInfo.rooms : rooms, tags: vInfo.tags || [] });
                    setEditingVenueInfo(true);
                  }} aria-label="Edit venue" style={{ ...chipStyle, flexShrink: 0, width: 26, height: 26, padding: 0, justifyContent: 'center' }}>{ICONS.edit}</button>
                </div>
                {openVenueInfoPopup === 'parking' && vInfo.parking && (
                  <div style={{ marginTop: 6, background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, padding: '8px 10px', fontSize: 11, color: '#c4c2f0', maxWidth: 280 }}>{vInfo.parking}</div>
                )}
                {openVenueInfoPopup === 'transit' && vInfo.transit && (
                  <div style={{ marginTop: 6, background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, padding: '8px 10px', fontSize: 11, color: '#c4c2f0', maxWidth: 280 }}>{vInfo.transit}</div>
                )}
              </>
            );
          })()}
        </div>}

        {/* Edit venue modal */}
        {editingVenueInfo && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 5000, background: '#000000cc', display: 'flex', alignItems: 'flex-end' }}>
            <div style={{ width: '100%', maxHeight: '85vh', overflowY: 'auto', WebkitOverflowScrolling: 'touch', background: '#13131f', borderRadius: '16px 16px 0 0', padding: '20px 20px 40px', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: '#e2e0ff' }}>Edit venue</div>
                <button onClick={() => setEditingVenueInfo(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
              </div>
              {[
                { key: 'url', label: 'Website', placeholder: 'https://venue-website.com' },
                { key: 'parking', label: 'Parking', placeholder: 'e.g. P+R De Uithof, or a street name' },
                { key: 'transit', label: 'Public transport', placeholder: 'e.g. Amsterdam Centraal, tram 5' },
              ].map(({ key, label, placeholder }) => (
                <div key={key} style={{ marginBottom: 14 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>{label}</div>
                  <input
                    value={venueEditInput[key] || ''}
                    onChange={e => setVenueEditInput(p => ({ ...p, [key]: e.target.value }))}
                    placeholder={placeholder}
                    style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '9px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13 }}
                  />
                </div>
              ))}
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>Rooms / stages</div>
                <TagManager
                  items={venueEditInput.rooms || []}
                  onRemove={room => setVenueEditInput(p => ({ ...p, rooms: p.rooms.filter(r => r !== room) }))}
                  input={newRoomInput}
                  onInput={setNewRoomInput}
                  onAdd={() => { const v2 = newRoomInput.trim(); if (!v2) return; setVenueEditInput(p => ({ ...p, rooms: [...new Set([...(p.rooms || []), v2])] })); setNewRoomInput(''); }}
                  placeholder="Add room / stage..."
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>Tags</div>
                <TagManager
                  items={venueEditInput.tags || []}
                  onRemove={tag => setVenueEditInput(p => ({ ...p, tags: p.tags.filter(t => t !== tag) }))}
                  input={newTagInput}
                  onInput={setNewTagInput}
                  onAdd={() => { const v2 = newTagInput.trim(); if (!v2) return; setVenueEditInput(p => ({ ...p, tags: [...new Set([...(p.tags || []), v2])] })); setNewTagInput(''); }}
                  placeholder="e.g. big venue, great sound..."
                />
              </div>
              <button onClick={() => {
                const next = { ...(settings.venueInfo || {}) };
                const { url, parking, transit, rooms: editedRooms, tags: editedTags } = venueEditInput;
                const cleaned = { url: url.trim(), parking: parking.trim(), transit: transit.trim(), rooms: editedRooms || [], tags: editedTags || [] };
                if (cleaned.url || cleaned.parking || cleaned.transit || cleaned.rooms.length || cleaned.tags.length) next[selectedVenue] = cleaned;
                else delete next[selectedVenue];
                onUpdateSetting('venueInfo', next);
                setEditingVenueInfo(false);
              }} style={{ width: '100%', background: '#a78bfa', border: 'none', borderRadius: 10, color: '#0c0c14', fontSize: 14, fontWeight: 700, padding: '12px', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}>Save</button>
            </div>
          </div>
        )}
        {venueDetailTab === 'overview' && !v.wantToVisit && (() => {
          const tileCount = [true, totalSpent > 0, !!v.avgRating, artists.length > 0, festivalActs.length > 0].filter(Boolean).length;
          return (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(tileCount, 4)}, 1fr)`, gap: 6, padding: '14px 16px 0' }}>
            <div style={{ background: '#13131f', borderRadius: 10, padding: '9px 4px', textAlign: 'center' }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>{v.pastCount}×</div>
              <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>visited</div>
            </div>
            {totalSpent > 0 && (
              <div style={{ background: '#13131f', borderRadius: 10, padding: '9px 4px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>€{totalSpent.toFixed(0)}</div>
                <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>total spent</div>
              </div>
            )}
            {v.avgRating && (
              <div style={{ background: '#13131f', borderRadius: 10, padding: '9px 4px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>★{v.avgRating.toFixed(1)}</div>
                <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>avg rating</div>
              </div>
            )}
            {artists.length > 0 && (
              <div style={{ background: '#13131f', borderRadius: 10, padding: '9px 4px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#a78bfa', lineHeight: 1 }}>{artists.length}</div>
                <div style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>artists</div>
              </div>
            )}
            {festivalActs.length > 0 && (
              <div style={{ background: '#16132a', border: '1px solid #2a2050', borderRadius: 10, padding: '9px 4px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#b39ddb', lineHeight: 1 }}>{festivalActs.length}</div>
                <div style={{ fontSize: 8, color: '#8b7fb8', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: 4 }}>artists</div>
              </div>
            )}
          </div>
          );
        })()}
        {venueDetailTab === 'overview' && v.wantToVisit && (
          <div style={{ padding: '14px 16px 0' }}>
            <button onClick={() => {
              const next = (settings.wantToVisitVenues || []).filter(w => w.name.toLowerCase() !== selectedVenue.toLowerCase());
              onUpdateSetting('wantToVisitVenues', next);
              setSelectedVenue(null);
            }} style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 8, color: 'var(--text-muted)', fontSize: 11, padding: '7px 12px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>
              Remove from want-to-go list
            </button>
          </div>
        )}
        {venueDetailTab === 'overview' && (() => {
          const vInfo = (settings.venueInfo || {})[selectedVenue] || {};
          const showRooms = settings.showVenueRooms !== false;
          const showTags = settings.showVenueTags !== false;
          const displayRooms = showRooms ? (vInfo.rooms && vInfo.rooms.length > 0 ? vInfo.rooms : rooms) : [];
          const displayTags = showTags ? (vInfo.tags || []) : [];
          if (displayRooms.length === 0 && displayTags.length === 0) return null;
          return (
            <div style={{ padding: '10px 16px 0' }}>
              {displayRooms.length > 0 && <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: displayTags.length > 0 ? 6 : 0 }}>Rooms/stages: {displayRooms.join(', ')}</div>}
              {displayTags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {displayTags.map(t => (
                    <span key={t} style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", padding: '3px 8px', borderRadius: 99, background: '#1a1a30', color: '#9d9bc0' }}>{t}</span>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {venueDetailTab === 'overview' && <MapRepair key={selectedVenue} concerts={concerts} settings={settings} onUpdateSetting={onUpdateSetting} venueName={selectedVenue} />}
        {/* Mini map */}
        {venueDetailTab === 'overview' && (() => {
          const vInfo = (settings.venueInfo || {})[selectedVenue] || {};
          if (!validCoordinates(vInfo.lat,vInfo.lng)) return null;
          const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([selectedVenue, v.city, v.country].filter(Boolean).join(' '))}`;
          return (
            <div style={{ padding: '12px 16px 0', position: 'relative' }}>
              <VenueMap points={[{ name: selectedVenue, lat: vInfo.lat, lng: vInfo.lng, pastCount: v.pastCount, upcomingCount: v.upcoming.length, shape: v.mapShape, wantToVisit: v.wantToVisit }]} focus={{ lat: vInfo.lat, lng: vInfo.lng, zoom: 14 }} interactive={false} showZoomControl clickOpensMaps height={260} />
              <a href={mapsHref} target="_blank" rel="noopener noreferrer" style={{ position: 'absolute', top: 20, right: 24, background: '#0c0c14dd', border: '1px solid #2e2e50', borderRadius: 8, padding: '4px 8px', fontSize: 10, color: '#c4c2f0', fontFamily: "'DM Mono', monospace", display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}>
                Open in Maps ↗
              </a>
            </div>
          );
        })()}

        {/* Gallery */}
        {venueDetailTab === 'gallery' && v.photos.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, padding: '14px 16px' }}>
            {v.photos.map(c => (
              <button key={c.id} onClick={() => onOpen(c)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                <PhotoImg path={c.photo} pos={c.photoPos} variant="memories" style={{ width: '100%', aspectRatio: '1', borderRadius: 6 }} />
              </button>
            ))}
          </div>
        )}

        {/* Shows list */}
        {venueDetailTab === 'shows' && <div style={{ padding: '14px 16px' }}>
          {(rooms.length > 1 || v.past.some(c => c.rating)) && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
              {[['date', 'Date'], ...(rooms.length > 1 ? [['room', 'Room']] : []), ...(v.past.some(c => c.rating) ? [['rating', 'Rating']] : [])].map(([id, label]) => (
                <button key={id} onClick={() => setVenueShowsSort(id)} style={{ padding: '5px 12px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: venueShowsSort === id ? 'var(--accent)' : '#13131f', color: venueShowsSort === id ? '#0c0c14' : '#6b6a8f', border: `1px solid ${venueShowsSort === id ? 'var(--accent)' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace", fontWeight: venueShowsSort === id ? 700 : 400 }}>{label}</button>
              ))}
            </div>
          )}
          {v.upcoming.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <button onClick={() => setShowVenueUpcoming(u => !u)} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 4px 8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 10, color: '#818cf8', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.1em' }}>Upcoming</span>
                  <span style={{ fontSize: 10, color: '#3a3a70', fontFamily: "'DM Mono', monospace", background: '#12122a', border: '1px solid #33397a', borderRadius: 99, padding: '1px 7px' }}>{v.upcoming.length}</span>
                </div>
                <span style={{ fontSize: 11, color: '#818cf8', transform: showVenueUpcoming ? 'rotate(180deg)' : 'none', display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
              </button>
              {showVenueUpcoming && v.upcoming.sort((a,b) => a.date.localeCompare(b.date)).map(c => (
                <button key={c.id} onClick={() => onOpen(c)} style={{ width: '100%', textAlign: 'left', background: '#0e0e1a', border: '1px solid #1f1f35', borderLeft: '3px solid #818cf8', borderRadius: 10, padding: '10px 14px', cursor: 'pointer', marginBottom: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13, color: '#e2e0ff', fontWeight: 500 }}>{c.artist}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{formatDate(c.date)}{c.room ? ` · ${c.room}` : ''}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          <button onClick={() => setShowVenuePast(p => !p)} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 4px 8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.1em' }}>Past shows</span>
              <span style={{ fontSize: 10, color: '#2e2e50', fontFamily: "'DM Mono', monospace", background: '#13131f', border: '1px solid #1f1f35', borderRadius: 99, padding: '1px 7px' }}>{v.past.length}</span>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', transform: showVenuePast ? 'rotate(180deg)' : 'none', display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
          </button>
          {showVenuePast && (() => {
            const sorted = [...v.past].sort((a, b) => {
              if (venueShowsSort === 'room') return (a.room || '').localeCompare(b.room || '') || b.date.localeCompare(a.date);
              if (venueShowsSort === 'rating') return (b.rating || 0) - (a.rating || 0) || b.date.localeCompare(a.date);
              return b.date.localeCompare(a.date);
            });
            // Group festivals with the same name (recurring festivals) into one row
            const festGroups = {};
            sorted.forEach(c => { if (c.type === 'festival') { (festGroups[c.artist] = festGroups[c.artist] || []).push(c); } });
            const groupedNames = new Set(Object.keys(festGroups).filter(name => festGroups[name].length > 1));
            const rendered = new Set();
            return sorted.map(c => {
              if (c.type === 'festival' && groupedNames.has(c.artist)) {
                if (rendered.has(c.artist)) return null;
                rendered.add(c.artist);
                const group = festGroups[c.artist].sort((a,b) => b.date.localeCompare(a.date));
                const ratedShows = group.filter(g => g.rating);
                const avgShowRating = ratedShows.length ? (ratedShows.reduce((s, g) => s + g.rating, 0) / ratedShows.length).toFixed(1) : null;
                const pricedShows = group.filter(g => ticketTotal(g) > 0);
                const avgSpend = pricedShows.length ? (pricedShows.reduce((s, g) => s + ticketTotal(g), 0) / pricedShows.length).toFixed(0) : null;
                const allActRatings = group.flatMap(g => (g.acts || []).filter(a => a.rating).map(a => a.rating));
                const avgActRating = allActRatings.length ? (allActRatings.reduce((s, r) => s + r, 0) / allActRatings.length).toFixed(1) : null;
                return (
                  <div key={c.artist} style={{ background: '#0e0e1a', border: '1px solid #1f1f35', borderLeft: '3px solid #f472b6', borderRadius: 10, padding: '10px 14px', marginBottom: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontSize: 13, color: '#e2e0ff', fontWeight: 700 }}>{c.artist}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>{c.city}</div>
                        <div style={{ fontSize: 10, color: '#f472b6', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>been {group.length}×</div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                        {avgShowRating && <div style={{ fontSize: 11, color: '#a78bfa', fontFamily: "'DM Mono', monospace" }}>★ {avgShowRating} avg</div>}
                        {avgSpend && <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>€{avgSpend} avg</div>}
                        {avgActRating && <div style={{ fontSize: 10, color: '#f472b6', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>★ {avgActRating} acts</div>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      {group.map(g => (
                        <button key={g.id} onClick={() => onOpen(g)} style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 99, color: '#a78bfa', fontSize: 11, padding: '3px 10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>{g.date.slice(0,4)}</button>
                      ))}
                    </div>
                  </div>
                );
              }
              return (
                <button key={c.id} onClick={() => onOpen(c)} style={{ width: '100%', textAlign: 'left', background: '#0e0e1a', border: '1px solid #1f1f35', borderLeft: '3px solid #a78bfa', borderRadius: 10, padding: '10px 14px', cursor: 'pointer', marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: 13, color: '#e2e0ff', fontWeight: 500 }}>{c.artist}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{formatDate(c.date)}{c.room ? ` · ${c.room}` : ''}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 8 }}>
                      {c.rating && <div style={{ fontSize: 11, color: '#a78bfa', fontFamily: "'DM Mono', monospace" }}>★ {c.rating}</div>}
                      {ticketTotal(c) > 0 && <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>€{ticketTotal(c).toFixed(2)}</div>}
                    </div>
                  </div>
                </button>
              );
            });
          })()}
        </div>}
      </div>
    );
  }

  const totalVenues = venueEntries.filter(v => v.pastCount > 0).length;
  const uniqueCountries = [...new Set(venueEntries.flatMap(v => v.shows.map(c => c.country)).filter(Boolean))].length;
  const uniqueCities = [...new Set(venueEntries.flatMap(v => v.shows.map(c => c.city)).filter(Boolean))].length;
  return (
    <div style={{ padding: '0 0 100px' }}>
      {/* Overview: one headline stat, location breakdown, top 3 */}
      {!search && totalVenues > 0 && (
        <div style={{ padding: '14px 16px 0' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 34, fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}><CountUp value={totalVenues} id="venues-total" /></span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>venues visited</span>
          </div>
          {(uniqueCities > 0 || uniqueCountries > 0) && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>
              across {uniqueCities} cit{uniqueCities !== 1 ? 'ies' : 'y'}{uniqueCountries > 0 ? `, ${uniqueCountries} countr${uniqueCountries !== 1 ? 'ies' : 'y'}` : ''}
            </div>
          )}
        </div>
      )}
      {/* Type pills + map toggle */}
      <div style={{ padding: '10px 16px 0', display: 'flex', gap: 6, alignItems: 'center' }}>
        {[['all','All'],['concerts','Shows'],['festivals','Fest']].map(([id,label]) => (
          <button key={id} onClick={() => setFilterType(id)} style={{ background:filterType===id?'#a78bfa':'none', border:`1px solid ${filterType===id?'#a78bfa':'#1f1f35'}`, borderRadius:99, padding:'5px 11px', cursor:'pointer', color:filterType===id?'#0c0c14':'#6b6a8f', fontSize:12, fontFamily:"'DM Mono', monospace", fontWeight:filterType===id?700:400, flexShrink:0 }}>{label}</button>
        ))}
        <div style={{ flex: 1 }} />
        <button onClick={() => setShowVenuesMap(m => !m)} style={{ background: showVenuesMap ? '#a78bfa' : 'none', border: `1px solid ${showVenuesMap ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: showVenuesMap ? '#0c0c14' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: showVenuesMap ? 700 : 400, flexShrink: 0 }}>
          Map
        </button>
        <button onClick={() => { setAddVenueInput({ name: '', city: '', country: '' }); setAddVenueError(null); setShowAddVenueForm(true); }} aria-label="Add a venue you want to visit" style={{ background: 'none', border: '1px solid #1f1f35', borderRadius: 99, width: 26, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#a78bfa', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>+</button>
      </div>

      {/* Add a "want to visit" venue */}
      {showAddVenueForm && (
        <ModalOverlay label="Venue you want to visit" style={{ position: 'fixed', inset: 0, zIndex: 5000, background: '#000000cc', display: 'flex', alignItems: 'flex-end' }} onDismiss={() => setShowAddVenueForm(false)}>
          <div style={{ width: '100%', background: '#13131f', borderRadius: '16px 16px 0 0', padding: '20px 20px 40px', boxSizing: 'border-box' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: '#e2e0ff' }}>Venue you want to visit</div>
              <button onClick={() => setShowAddVenueForm(false)} aria-label="Close dialog" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
              Name and city are needed to place it correctly on the map — a venue name alone is often ambiguous. Everything else (website, parking, transit, tags) can be added later from its own page.
            </div>
            {[
              { key: 'name', label: 'Venue name', placeholder: 'e.g. Wembley Arena', required: true },
              { key: 'city', label: 'City', placeholder: 'e.g. London', required: true },
              { key: 'country', label: 'Country (optional)', placeholder: 'e.g. United Kingdom', required: false },
            ].map(({ key, label, placeholder, required }) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>{label}{required && <span style={{ color: '#a78bfa' }}> *</span>}</div>
                <input
                  data-initial-focus={key === 'name' ? true : undefined}
                  aria-label={label}
                  value={addVenueInput[key]}
                  onChange={e => { setAddVenueInput(p => ({ ...p, [key]: e.target.value })); setAddVenueError(null); }}
                  placeholder={placeholder}
                  style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '9px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13 }}
                />
              </div>
            ))}
            <VenueLookup name={addVenueInput.name} city={addVenueInput.city} country={addVenueInput.country} onChoose={venue=>setAddVenueInput({name:venue.name,city:venue.city,country:venue.country})} />
            {addVenueError && (
              <div style={{ fontSize: 11, color: '#f87171', marginBottom: 12, lineHeight: 1.5 }}>{addVenueError}</div>
            )}
            <button disabled={!addVenueInput.name.trim() || !addVenueInput.city.trim() || addVenueSaving} onClick={async () => {
              const entry = { name: addVenueInput.name.trim(), city: addVenueInput.city.trim(), country: addVenueInput.country.trim() };
              if (!entry.name || !entry.city) return;
              setAddVenueSaving(true);
              setAddVenueError(null);
              const coords = await geocodeVenue(entry.name, entry.city, entry.country);
              setAddVenueSaving(false);
              if (!coords) {
                setAddVenueError("Couldn't find that on the map — check the spelling, or save it anyway without a map pin.");
                return;
              }
              const next = [...(settings.wantToVisitVenues || []), entry];
              onUpdateSetting('wantToVisitVenues', next);
              const info = { ...(settings.venueInfo || {}) };
              info[entry.name] = { ...(info[entry.name] || {}), ...coords };
              onUpdateSetting('venueInfo', info);
              setShowAddVenueForm(false);
              setSelectedVenue(entry.name);
            }} style={{ width: '100%', background: '#a78bfa', border: 'none', borderRadius: 10, color: '#0c0c14', fontSize: 14, fontWeight: 700, padding: '12px', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", opacity: !addVenueInput.name.trim() || !addVenueInput.city.trim() || addVenueSaving ? 0.5 : 1 }}>
              {addVenueSaving ? 'Finding it on the map…' : 'Add'}
            </button>
            {addVenueError && (
              <button onClick={() => {
                const entry = { name: addVenueInput.name.trim(), city: addVenueInput.city.trim(), country: addVenueInput.country.trim() };
                const next = [...(settings.wantToVisitVenues || []), entry];
                onUpdateSetting('wantToVisitVenues', next);
                setShowAddVenueForm(false);
                setSelectedVenue(entry.name);
              }} style={{ width: '100%', background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: 'var(--text-muted)', fontSize: 12, padding: '10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace", marginTop: 8 }}>
                Save without a map pin
              </button>
            )}
          </div>
        </ModalOverlay>
      )}
      {/* Search + sort */}
      <div style={{ padding: '8px 16px 12px', display: 'flex', gap: 8, alignItems: 'center' }}>
        <input aria-label="Search venues..."
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search venues..."
          style={{ flex: 1, minWidth: 0, background: '#0c0c14', border: '1px solid #1f1f35', borderRadius: 8, color: '#c4c2f0', padding: '7px 11px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, boxSizing: 'border-box' }}
        />
        <button onClick={() => setShowSort(s => !s)} style={{ background: showSort || sortBy !== 'most-visited' ? '#1a1a30' : 'none', border: `1px solid ${showSort || sortBy !== 'most-visited' ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: sortBy !== 'most-visited' ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: sortBy !== 'most-visited' ? 700 : 400, flexShrink: 0 }}>
          Sort{sortBy !== 'most-visited' ? ' ↕' : ''}
        </button>
        <button onClick={() => { setShowFilters(f => !f); setShowSort(false); }} style={{ background: showFilters || activeFilterCount > 0 ? '#1a1a30' : 'none', border: `1px solid ${showFilters || activeFilterCount > 0 ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: activeFilterCount > 0 ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: activeFilterCount > 0 ? 700 : 400, flexShrink: 0 }}>
          {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
        </button>
        <button onClick={() => onUpdateSetting('venuesCompactView', !compact)} style={{ background: compact ? '#1a1a30' : 'none', border: `1px solid ${compact ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: compact ? '#a78bfa' : '#6b6a8f', fontSize: 13, flexShrink: 0, lineHeight: 1 }} title={compact ? 'Switch to expanded view' : 'Switch to compact view'}>
          {compact ? '▤' : '☰'}
        </button>
      </div>
      {showSort && (
        <div style={{ margin: '0 16px 8px', background: '#13131f', border: '1px solid #1f1f35', borderRadius: 10, padding: '10px 12px' }}>
          {sortBy !== 'most-visited' && <button onClick={() => setSortBy('most-visited')} style={{ marginBottom: 8, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[{id:'most-visited',label:'Most visited'},{id:'alpha',label:'A–Z'},{id:'recent',label:'Recently visited'},{id:'rating',label:'Best rated'}].map(s => (
              <button key={s.id} onClick={() => setSortBy(s.id)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: sortBy === s.id ? '#a78bfa' : '#0c0c14', color: sortBy === s.id ? '#0c0c14' : '#6b6a8f', border: `1px solid ${sortBy === s.id ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{s.label}</button>
            ))}
            <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} title="Flip direction" style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: '#0c0c14', color: '#a78bfa', border: '1px solid #2e2e50', fontFamily: "'DM Mono', monospace" }}>
              {sortDir === 'asc' ? '↑ asc' : '↓ desc'}
            </button>
          </div>
        </div>
      )}
      {showFilters && (
        <div style={{ margin: '0 16px 8px', background: '#13131f', border: '1px solid #1f1f35', borderRadius: 10, padding: '10px 12px' }}>
          {activeFilterCount > 0 && <button onClick={() => { setFilterCountry('all'); setFilterWantToGo(false); setFilterMinVisited(0); }} style={{ marginBottom: 8, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
          {allVenueCountries.length > 1 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Country</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button onClick={() => setFilterCountry('all')} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterCountry === 'all' ? '#a78bfa' : '#0c0c14', color: filterCountry === 'all' ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterCountry === 'all' ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>All</button>
                {allVenueCountries.map(c => (
                  <button key={c} onClick={() => setFilterCountry(filterCountry === c ? 'all' : c)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterCountry === c ? '#a78bfa' : '#0c0c14', color: filterCountry === c ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterCountry === c ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{c}</button>
                ))}
              </div>
            </div>
          )}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Min. times visited</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[0, 2, 3, 5].map(n => (
                <button key={n} onClick={() => setFilterMinVisited(n)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterMinVisited === n ? '#a78bfa' : '#0c0c14', color: filterMinVisited === n ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterMinVisited === n ? '#a78bfa' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>{n === 0 ? 'Any' : `${n}+`}</button>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Want to go</div>
            <button onClick={() => setFilterWantToGo(w => !w)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: filterWantToGo ? '#34d399' : '#0c0c14', color: filterWantToGo ? '#0c0c14' : '#6b6a8f', border: `1px solid ${filterWantToGo ? '#34d399' : '#1f1f35'}`, fontFamily: "'DM Mono', monospace" }}>Only want-to-go</button>
          </div>
        </div>
      )}

      <MapRepair concerts={concerts} settings={settings} onUpdateSetting={onUpdateSetting} />
      {showVenuesMap && (() => {
        const mapPoints = sorted.map(v => {
          const info = (settings.venueInfo || {})[v.name] || {};
          return { name: v.name, lat: info.lat, lng: info.lng, pastCount: v.pastCount, upcomingCount: v.upcoming.length, shape: v.mapShape, country: v.country, wantToVisit: v.wantToVisit };
        }).filter(p => validCoordinates(p.lat,p.lng));
        const useCountryDefault = settings.mapDefaultRegion === 'country' && settings.defaultCountry;
        const fitPoints = useCountryDefault ? mapPoints.filter(p => p.country === settings.defaultCountry) : null;
        return (
          <div style={{ padding: '0 16px' }}>
            <VenueMap points={mapPoints} fitPoints={fitPoints && fitPoints.length > 0 ? fitPoints : null} onSelect={name => setSelectedVenue(name)} />
            {(() => {
              const t = travelSummary(concerts, settings.venueInfo, { today: localDay() });
              if (t.hops === 0) return null;
              return <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.5, color: '#c4c2f0' }}>
                <strong style={{ fontFamily: "'Syne', sans-serif" }}>About {t.km.toLocaleString('en-GB')} km</strong> between your venues, show to show (in a straight line).
                {t.missing > 0 && <span style={{ color: '#9491b8' }}> {t.missing} show{t.missing === 1 ? ' has' : 's have'} no map position yet and {t.missing === 1 ? 'is' : 'are'} left out.</span>}
              </div>;
            })()}
            <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", whiteSpace: 'nowrap', overflowX: 'auto' }}>
              <span style={{ flexShrink: 0 }}><span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#a78bfa', marginRight: 3 }} />visited</span>
              <span style={{ flexShrink: 0 }}><span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#818cf8', marginRight: 3 }} />upcoming</span>
              <span style={{ flexShrink: 0 }}><span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#fbbf24', marginRight: 3 }} />want to go</span>
              <span style={{ flexShrink: 0 }}><span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#6b6a8f', marginRight: 3 }} />concert</span>
              <span style={{ flexShrink: 0 }}><span style={{ display: 'inline-block', width: 7, height: 7, background: '#6b6a8f', marginRight: 3, transform: 'rotate(45deg)' }} />festival</span>
            </div>
          </div>
        );
      })()}

      {/* Venue list */}
      {!showVenuesMap && (
      <div style={{ padding: '0 16px' }}>
        {sorted.map(v => (
          <button key={v.name} onClick={() => setSelectedVenue(v.name)} style={{ width: '100%', textAlign: 'left', background: '#0e0e1a', border: '1px solid #1f1f35', borderLeft: `3px solid ${v.wantToVisit ? '#34d399' : v.pastCount >= 5 ? '#a78bfa' : v.pastCount >= 3 ? '#6d5fa8' : v.pastCount >= 2 ? '#3d3564' : '#2e2e4a'}`, borderRadius: compact ? 8 : 10, padding: compact ? '7px 12px' : '11px 14px', cursor: 'pointer', marginBottom: compact ? 4 : 7, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {v.vIcon && <span style={{ fontSize: 13, flexShrink: 0 }}>{v.vIcon}</span>}
                <div style={{ fontSize: compact ? 12 : 14, color: '#e2e0ff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><HighlightMatch text={v.name} query={search} /></div>
                {!compact && v.wantToVisit && <span style={{ fontSize: 9, color: '#34d399', fontFamily: "'DM Mono', monospace", border: '1px solid #1e3a2e', borderRadius: 99, padding: '1px 6px', flexShrink: 0 }}>want to go</span>}
              </div>
              {!compact && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>
                  {v.wantToVisit ? (v.city || v.country || 'no shows logged yet') : `${v.city ? `${v.city} · ` : ''}${v.pastCount}× past${v.upcoming.length > 0 ? ` · ${v.upcoming.length} upcoming` : ''}`}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              {!compact && v.avgRating && <div style={{ fontSize: 11, color: '#a78bfa', fontFamily: "'DM Mono', monospace" }}>★ {v.avgRating.toFixed(1)}</div>}
              {compact ? <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{v.pastCount}×</span> : (v.avgTicket && <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>€{v.avgTicket.toFixed(0)} avg</div>)}
            </div>
          </button>
        ))}
        {sorted.length === 0 && <EmptyState icon="📍" title="No venues found" detail="Try another search or filter, or log a show at one." />}
      </div>
      )}
    </div>
  );
}

// Shared entry menu, also used inside the form to change a selection without
// unmounting the form or losing the details already entered.
function QuickShowChoices({ initialType = 'concert', initialAttendanceMode = 'in_person', selectedStatus = null, onChoose, onDiscover }) {
  const [kind, setKind] = useState(initialType === 'festival' ? 'festival' : initialAttendanceMode === 'online' ? 'online' : 'concert');
  return (
    <div>
      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 27, fontWeight: 800, color: '#e2e0ff' }}>Add a show</div>
      <p style={{ fontSize: 13, color: '#9491b8', lineHeight: 1.5, margin: '8px 0 24px' }}>A memory, a booked night, or something on your radar.</p>
      {onDiscover && <button type="button" onClick={onDiscover} style={{padding:'6px 0',marginBottom:18,border:0,background:'none',color:'var(--accent, #a78bfa)',textAlign:'left',fontSize:12,fontFamily:"'DM Mono', monospace",cursor:'pointer'}}>Discover upcoming shows ›</button>}
      <div style={{fontSize:11,color:'#9491b8',marginBottom:10}}>SHOW TYPE</div>
      <div role="group" aria-label="Show type" style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
        {[['concert', 'Concert'], ['online', 'Online'], ['festival', 'Festival']].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)} style={{ flex: 1, minHeight: 42, borderRadius: 10, background: kind === value ? '#252039' : '#13131f', border: `1px solid ${kind === value ? '#a78bfa' : '#2e2e50'}`, color: kind === value ? '#cbb8ff' : '#9491b8', fontSize: 13, cursor: 'pointer' }}>{label}</button>
        ))}
      </div>
      {[
        { status: 'past', title: 'I was there', description: 'Capture a show you’ve already seen', path: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> },
        { status: 'upcoming', title: 'I’m going', description: 'An upcoming show with a ticket', path: <><path d="M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Z" /><path d="M15 5v3m0 3v2m0 3v3" /></> },
        { status: 'wishlist', title: 'Want to go', description: 'Keep it on your wishlist', path: <path d="M6 4h12v17l-6-4-6 4V4Z" /> },
      ].map(({ status, title, description, path }) => (
        <button key={status} type="button" aria-pressed={selectedStatus === status} onClick={() => onChoose({ type: kind === 'festival' ? 'festival' : 'concert', attendanceMode: kind === 'online' ? 'online' : 'in_person', status })} style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', width: '100%', padding: '17px 14px', marginBottom: 12, borderRadius: 14, border: `1px solid ${selectedStatus === status ? '#a78bfa' : '#2e2e50'}`, background: selectedStatus === status ? '#252039' : '#13131f', color: '#e2e0ff', cursor: 'pointer' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>{path}</svg>
          <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>{title}</span><span style={{ display: 'block', color: '#9491b8', fontSize: 12, marginTop: 4 }}>{description}</span></span>
          <span aria-hidden="true" style={{ color: '#a78bfa' }}>{selectedStatus === status ? '✓' : '›'}</span>
        </button>
      ))}
    </div>
  );
}

// The sheet for logging a new show. Which fields appear depends on the
// initial* props, which the caller has already collected via the add-flow chooser
// quick choices in MAIN APP: a festival gets an acts list instead of
// support acts, an online show swaps venue/city for platform, and a wishlist entry
// hides everything retrospective (rating, setlist, photo).
// * `friends` / `allArtists` / `recentFriends` are autocomplete sources derived from
// * the existing library — typing a new value is always allowed, which is what
// * creates new artists and friends in the first place.
// * `onUpdateSetting` is threaded down so a brand-new tag typed here can be promoted
// * to a permanent option via SaveTagPrompt without leaving the form.
// * Builds the concert object and hands it to `onSave`; it never writes directly.
function AddConcertForm({ onSave, onClose, settings = {}, onUpdateSetting = null, friends = [], allArtists = [], recentFriends = [], initialType = 'concert', initialAttendanceMode = 'in_person', initialWishlist = false, initialStatus = 'past', initialDraft = null, concerts = [], photosEnabled = false }) {
  const [editorTab, setEditorTab] = useState('show');
  const [draftId] = useState(() => `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [showChoices, setShowChoices] = useState(false);
  const [chosenStatus, setChosenStatus] = useState(initialStatus);
  useBackButton(() => showChoices ? setShowChoices(false) : onClose());
  const [pendingTag, setPendingTag] = useState(null);
  const [form, setForm] = useState({
    artist: '', date: '', endDate: '', venue: '', room: '', city: '', country: settings.defaultCountry || [...concerts].sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0]?.country || '',
    type: initialType === 'wish' ? 'concert' : initialType, wishlist: initialType === 'wish' || initialWishlist, tour: '', support: [], friends: [], solo: false,
    rating: null, tickets: [], merch: [], notes: '',
    ticketType: null, ticketAddons: [],
    genre: null, subgenre: null, language: [], venueSize: null, seenAs: 'Headliner',
    acts: [], attendanceMode: initialAttendanceMode, onlineType: 'concert', platform: '',
    ...(initialDraft || {}),
  })
  const [supportInput, setSupportInput] = useState('')
  const [supportRole, setSupportRole] = useState('support')
  const [friendInput, setFriendInput] = useState('')
  const [showFriendPicker, setShowFriendPicker] = useState(false)
  const [errors, setErrors] = useState({})
  const invalidFieldRef = useRef(null)
  useEffect(() => { invalidFieldRef.current?.focus() }, [errors])
  const requiredField = key => key === "artist" || (!form.wishlist && (key === "date" || form.attendanceMode !== "online"))
  const fieldProps = key => ({ id: `add-show-${key}`, "aria-label": key === "artist" ? "Artist or festival" : key, "aria-required": requiredField(key), "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? "add-show-errors" : undefined, ref: Object.keys(errors)[0] === key ? invalidFieldRef : undefined })
  const [sfStatus, setSfStatus] = useState(null)
  const [sfMsg, setSfMsg] = useState('')
  const [openCards, setOpenCards] = useState([])
  const [sfUrl, setSfUrl] = useState('')
  const fillFromSetlistUrl = async () => {
    if (!sfUrl.trim()) return;
    setSfStatus('loading'); setSfMsg('');
    try {
      const r = await apiFetch(`/api/setlist?url=${encodeURIComponent(sfUrl.trim())}`, { signal: AbortSignal.timeout(15000) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { setSfStatus('error'); setSfMsg([401,429].includes(r.status) && data.error ? data.error : 'Could not read that link — is it a setlist.fm setlist URL?'); return; }
      setForm(f => ({
        ...f,
        artist: f.artist || data.artist || f.artist,
        date: f.date || data.date || f.date,
        venue: f.venue || data.venue || f.venue,
        city: f.city || data.city || f.city,
        country: f.country || data.country || f.country,
        tour: f.tour || data.tour || f.tour,
        setlist: (f.setlist && f.setlist.length) ? f.setlist : (data.songs || []),
      }));
      setSfStatus('done');
      setSfMsg(`Filled${data.artist ? ` · ${data.artist}` : ''}${data.songs?.length ? ` · ${data.songs.length} songs` : ''}${!data.venue ? ' · details need API key' : ''}`);
      setSfUrl('');
    } catch (e) { setSfStatus('error'); setSfMsg('Fetch failed — check your connection'); }
  };
  // Once a date is entered it remains the source of truth used throughout the app.
  const quickUpcoming = form.date ? !isPast(form.date) : chosenStatus === 'upcoming';
  const selectionStatus = form.wishlist ? 'wishlist' : quickUpcoming ? 'upcoming' : 'past';
  const autoFillFromSearch = async () => {
    setSfStatus('loading'); setSfMsg('');
    try {
      const r = await apiFetch(`/api/setlist?artist=${encodeURIComponent(form.artist)}&date=${form.date}`, { signal: AbortSignal.timeout(15000) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setSfStatus('error');
        setSfMsg([401,429].includes(r.status) && data.error ? data.error : r.status === 404 ? 'No setlist found for that artist + date' : r.status === 501 ? 'Search not available (no API key configured)' : 'Fetch failed — try again');
        return;
      }
      setForm(f => ({
        ...f,
        venue: f.venue || data.venue || f.venue,
        city: f.city || data.city || f.city,
        country: f.country || data.country || f.country,
        tour: f.tour || data.tour || f.tour,
        setlist: (f.setlist && f.setlist.length) ? f.setlist : (data.songs || []),
      }));
      setSfStatus('done');
      setSfMsg(`Filled${data.venue ? ` · ${data.venue}` : ''}${data.songs?.length ? ` · ${data.songs.length} songs` : ' · no songs listed'}`);
    } catch (e) {
      setSfStatus('error'); setSfMsg('Fetch failed — check your connection');
    }
  };

  const [citySuggestions, setCitySuggestions] = useState([])
  const [countrySuggestions, setCountrySuggestions] = useState([])
  const cityBook = {};
  [...concerts].sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(c => { if (c.city) cityBook[c.city] = c.country || ''; });
  const countryList = [...new Set(concerts.map(c => c.country).filter(Boolean))].sort();
  const handleCityChange = (val) => {
    update('city', val)
    if (val.trim().length > 0) setCitySuggestions(Object.keys(cityBook).filter(v => v.toLowerCase().includes(val.toLowerCase())).slice(0, 6))
    else setCitySuggestions([])
  }
  const selectCity = (v) => { setForm(f => ({ ...f, city: v, country: f.country || cityBook[v] || f.country })); setCitySuggestions([]) }
  const handleCountryChange = (val) => {
    update('country', val)
    if (val.trim().length > 0) setCountrySuggestions(countryList.filter(v => v.toLowerCase().includes(val.toLowerCase())).slice(0, 6))
    else setCountrySuggestions([])
  }
  const selectCountry = (v) => { update('country', v); setCountrySuggestions([]) }
  const [artistSuggestions, setArtistSuggestions] = useState([])
  const [showDetails, setShowDetails] = useState(false)
  const merchCategories = settings.merchCategories || ['T-shirt','Hoodie','Crewneck','Tote bag','Poster','Hat / Cap','Other']
  const addMerchItem = () => setForm(f => ({ ...f, merch: [...f.merch, { item: merchCategories[0], price: '' }] }))
  const updateMerch = (i, key, val) => setForm(f => ({ ...f, merch: f.merch.map((m, j) => j === i ? { ...m, [key]: val } : m) }))
  const removeMerch = (i) => setForm(f => ({ ...f, merch: f.merch.filter((_, j) => j !== i) }))

  const update = (key, val) => setForm(f => { const next = { ...f, [key]: val }; return ['criedSong', 'setlist', 'supportSetlists'].includes(key) ? withCriedTag(next) : next; })

  const handleArtistChange = (val) => {
    update('artist', val)
    if (val.trim().length > 0) {
      const matches = allArtists.filter(a => a.toLowerCase().includes(val.toLowerCase())).slice(0, 6)
      setArtistSuggestions(matches)
    } else {
      setArtistSuggestions([])
    }
  }

  const [venueSuggestions, setVenueSuggestions] = useState([])
  const venueBook = {};
  [...concerts].sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(c => {
    if (c.venue) venueBook[c.venue] = { city: c.city || '', country: c.country || '', venueSize: c.venueSize || null };
  });
  const handleVenueChange = (val) => {
    update('venue', val)
    if (val.trim().length > 0) setVenueSuggestions(Object.keys(venueBook).filter(v => v.toLowerCase().includes(val.toLowerCase())).slice(0, 6))
    else setVenueSuggestions([])
  }
  const selectVenue = (v) => {
    const b = venueBook[v] || {};
    setForm(f => ({ ...f, venue: v, city: b.city || f.city, country: b.country || f.country, venueSize: b.venueSize || f.venueSize }));
    setVenueSuggestions([])
  }

  const selectArtist = (name) => {
    const prev = concerts.filter(c => c.artist === name && c.genre).sort((a, b) => b.date.localeCompare(a.date))[0]
    setForm(f => ({
      ...f,
      artist: name,
      genre: prev?.genre || f.genre,
      subgenre: prev?.subgenre || f.subgenre,
    }))
    setArtistSuggestions([])
  }

  const toggleFriend = (name) => setForm(f => ({
    ...f,
    friends: f.friends.includes(name) ? f.friends.filter(x => x !== name) : [...f.friends, name],
    solo: false
  }))

  const addCustomFriend = () => {
    const name = friendInput.trim()
    if (!name || form.friends.includes(name)) return
    setForm(f => ({ ...f, friends: [...f.friends, name], solo: false }))
    setFriendInput('')
  }

  const addSupport = () => {
    const t = supportInput.trim()
    if (!t || form.support.some(x => getSupportName(x) === t)) return
    setForm(f => ({ ...f, support: [...f.support, { name: t, role: supportRole }] }))
    setSupportInput('')
  }

  const validate = () => {
    const e = {}
    if (!form.artist.trim()) e.artist = true
    if (!form.wishlist && !form.date) e.date = true
    if (!form.wishlist && form.attendanceMode !== 'online' && !form.venue.trim()) e.venue = true
    if (!form.wishlist && form.attendanceMode !== 'online' && !form.city.trim()) e.city = true
    if (!form.wishlist && form.attendanceMode !== 'online' && !form.country.trim()) e.country = true
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = () => {
    if (photoBusy) return;
    if (!validate()) { setEditorTab('show'); return; }
    const id = draftId
    const entry = { ...form, id }
    if (form.wishlist && !form.date) entry.date = '9999-12-31' // far future so isPast never fires
    onSave(entry)
  }

  const inputStyle = {
    width: '100%', background: '#13131f', border: '1px solid #2a4a3a',
    borderRadius: 8, color: '#c4c2f0', padding: '8px 12px',
    fontFamily: "'DM Mono', monospace", fontSize: 13, boxSizing: 'border-box'
  }
  const errStyle = { ...inputStyle, border: '1px solid #f472b6' }
  const fieldLabel = (text) => {
    const key = /^(Artist|Festival name)/.test(text) ? 'artist' : /^(Start date|Date)/.test(text) ? 'date' : /^(Venue(?: name)?(?: \*)?$|Festival site|Festival grounds)/.test(text) ? 'venue' : /^City/.test(text) ? 'city' : /^Country/.test(text) ? 'country' : null
    const label = key ? text.replace(/ \*$/, '') + (requiredField(key) ? ' *' : ' (optional)') : text
    return <label htmlFor={key ? 'add-show-' + key : undefined} style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</label>
  }

  const allFriendChoices = [...new Set([...friends, ...form.friends])].sort()

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 100, display: 'flex', alignItems: 'flex-end' }}>
      <div className="show-editor" style={{ width: '100%', maxHeight: '94dvh', background: '#0c0c14', borderRadius: '20px 20px 0 0', boxShadow: '0 -8px 40px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0 0', flexShrink: 0 }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: '#2e2e50' }} />
        </div>
        <div style={{ padding: '12px 20px 14px', borderBottom: '1px solid #1e3028', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          <button onClick={onClose} aria-label="Close show editor" style={{ minWidth: 44, minHeight: 44, background: 'none', border: 'none', color: '#a78bfa', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: '1rem', overflowWrap: 'anywhere', fontWeight: 800, color: form.type === 'festival' ? '#f472b6' : '#e2e0ff' }}>{form.type === 'festival' ? 'Add festival' : 'Add concert'}</div>
          </div>
          {!showChoices && <button onClick={handleSave} disabled={photoBusy} style={{ background: 'var(--accent-strong)', border: '1px solid var(--accent-strong)', color: '#0c0c14', borderRadius: 8, padding: '7px 16px', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>Save</button>}
        </div>
        {!showChoices && <div style={{ margin: '12px 20px 0', padding: '8px 11px', borderRadius: 9, background: '#211b33', border: '1px solid #51416e', display: 'flex', alignItems: 'center', gap: 8, color: '#cbb8ff', fontSize: 12, flexShrink: 0 }}>
          <span aria-hidden="true">✓</span>
          <span>{selectionStatus === 'wishlist' ? 'Wishlist' : selectionStatus === 'upcoming' ? 'Upcoming' : 'Past show'} · {form.type === 'festival' ? 'Festival' : form.attendanceMode === 'online' ? 'Online' : 'Concert'}</span>
          <button type="button" aria-label="Change show selection" onClick={() => setShowChoices(true)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#cbb8ff', padding: '6px 0 6px 10px', cursor: 'pointer', fontSize: 12 }}>Change</button>
        </div>}
        {showChoices && <div style={{ padding: '18px 20px', overflowY: 'auto', flex: 1 }}>
          <button type="button" onClick={() => setShowChoices(false)} style={{ background: 'none', border: 'none', padding: '0 0 18px', color: '#a78bfa', cursor: 'pointer' }}>← Keep current selection</button>
          <QuickShowChoices initialType={form.type} initialAttendanceMode={form.attendanceMode} selectedStatus={selectionStatus} onChoose={({ type, attendanceMode, status }) => {
            setChosenStatus(status);
            setForm(f => ({ ...f, type, attendanceMode, wishlist: status === 'wishlist', date: f.date && status !== 'wishlist' && (status === 'upcoming') !== !isPast(f.date) ? '' : f.date }));
            setErrors({});
            setShowChoices(false);
          }} />
        </div>}
        {!showChoices && Object.keys(errors).length > 0 && <p id="add-show-errors" role="alert" style={{ color: '#f472b6', margin: '12px 20px' }}>Please complete: {Object.keys(errors).join(', ')}.</p>}
        {!showChoices && <ConcertEditorTabs value={editorTab} onChange={setEditorTab} festival={form.type === 'festival'} />}
        <div style={{ padding: '18px 20px', overflowY: 'auto', flex: 1, display: showChoices ? 'none' : undefined }}>
        {editorTab === 'setlist' && form.type !== 'festival' && <div>
          <SetlistSection concert={{ ...form, id: draftId }} settings={settings} onSaveSetlist={v => update('setlist', v)} allArtists={allArtists} />
          {form.support.filter(s => getSupportRole(s) !== 'guest').map(s => { const name = getSupportName(s); return <details key={name} style={{ marginTop: 18 }}><summary style={{ color: '#c4b5fd', cursor: 'pointer', marginBottom: 12 }}>{name}</summary><SetlistSection concert={{ ...form, id: draftId }} settings={settings} overrideArtist={name} overrideSongs={form.supportSetlists?.[name] || []} onSaveSetlist={v => setForm(f => withCriedTag({ ...f, supportSetlists: { ...f.supportSetlists, [name]: v } }))} allArtists={allArtists} /></details>; })}
        </div>}
        {editorTab === 'memories' && <div style={{ marginBottom: 18 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", color: '#e2e0ff', marginBottom: 12 }}>Concert photo</div>
          {form.photo && <PhotoAdjust path={form.photo} pos={form.photoPos} onChange={v => update('photoPos', v)} />}
          {photosEnabled ? <label style={{ display: 'block', color: '#c4b5fd', marginTop: 12, fontSize: 13 }}>{photoBusy ? 'Uploading…' : form.photo ? 'Replace photo' : 'Upload photo'}<input aria-label="Concert photo" type="file" accept="image/*" disabled={photoBusy} style={{ display: 'block', marginTop: 8, maxWidth: '100%' }} onChange={async e => {
            const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
            setPhotoBusy(true); setPhotoError('');
            try { const path = await uploadConcertPhoto(draftId, file); setForm(f => ({ ...f, photo: path, photoPos: null })); }
            catch (err) { setPhotoError(err.message || 'Photo upload failed. Please try again.'); }
            finally { setPhotoBusy(false); }
          }} /></label> : <p style={{ color: '#9491b8', fontSize: 13 }}>Sign in to upload a photo.</p>}
          {photoError && <p role="alert" style={{ color: '#fda4af' }}>{photoError}</p>}
        </div>}
        {(() => {
          const isFest = form.type === 'festival';
          const sectionIcon = (svg, color) => (
            <div style={{ width: 26, height: 26, borderRadius: 8, background: `${color}22`, color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{svg}</div>
          );
          const ICONS = {
            details: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>,
            acts: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>,
            experience: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 17.3 6.2 21l1.6-6.6L2.5 10l6.7-.6L12 3.3l2.8 6.1 6.7.6-5.3 4.4 1.6 6.6z"/></svg>,
            financial: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 15.5c.5.8 1.4 1.3 2.5 1.3 1.5 0 2.5-.8 2.5-2s-1-1.7-2.5-2-2.5-.8-2.5-2 1-2 2.5-2c1.1 0 2 .5 2.5 1.3M12 6.5v11"/></svg>,
            notes: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>,
          };
          const card = (title, content) => (
            <div key={title} hidden={editorSectionTab(title) !== editorTab} style={{ background: '#13131f', border: '1px solid #1f1f35', borderRadius: 14, padding: '16px', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, paddingBottom: 10, borderBottom: '1px solid #1a1a2e' }}>
                {sectionIcon(ICONS.details, isFest ? '#f472b6' : '#a78bfa')}
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: '#e2e0ff' }}>{title}</div>
              </div>
              {content}
            </div>
          );
          const foldCard = (title, content, hasData = false) => {
            const open = !openCards.includes(title);
            const iconMap = { 'Acts seen': ['acts', '#818cf8'], 'Your experience': ['experience', '#a78bfa'], 'Financial': ['financial', '#34d399'], 'Notes': ['notes', '#6b6a8f'] };
            const [iconKey, iconColor] = iconMap[title] || [null, '#a78bfa'];
            return (
              <div key={title} hidden={editorSectionTab(title) !== editorTab} style={{ background: '#13131f', border: '1px solid #1f1f35', borderRadius: 14, marginBottom: 12, overflow: 'hidden' }}>
                <button onClick={() => setOpenCards(o => open ? [...o, title] : o.filter(t => t !== title))} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: '12px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {iconKey && sectionIcon(ICONS[iconKey], iconColor)}
                    <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, color: open ? '#e2e0ff' : '#9b97d4' }}>{title}{!open && hasData && <span style={{ color: '#4ade80', fontSize: 11, marginLeft: 6 }}>●</span>}</span>
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: "'DM Mono', monospace" }}>{open ? '−' : '+'}</span>
                </button>
                {open && <div style={{ padding: '0 16px 16px' }}>{content}</div>}
              </div>
            );
          };
          const financialContent = (
            <>
              {!isFest && (
                <div style={{ marginBottom: 12 }}>
                  {fieldLabel('Ticket type')}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {(settings.ticketTypes || ['GA','GC','Seated']).map(t => <button key={t} onClick={() => update('ticketType', form.ticketType === t ? null : t)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: form.ticketType === t ? '#a78bfa' : '#0c0c14', color: form.ticketType === t ? '#0c0c14' : '#6b6a8f', border: `1px solid ${form.ticketType === t ? '#a78bfa' : '#2e2e50'}`, fontWeight: form.ticketType === t ? 700 : 400 }}>{t}</button>)}
                  </div>
                  {fieldLabel('Add-ons')}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(settings.ticketAddons || ['Barricade','VIP','Soundcheck','Hi-touch','Send-off','Early entry']).map(a => { const on = (form.ticketAddons || []).includes(a); return <button key={a} onClick={() => update('ticketAddons', on ? (form.ticketAddons || []).filter(x => x !== a) : [...(form.ticketAddons || []), a])} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: on ? '#f472b6' : '#0c0c14', color: on ? '#0c0c14' : '#6b6a8f', border: `1px solid ${on ? '#f472b6' : '#2e2e50'}`, fontWeight: on ? 700 : 400 }}>{a}</button>; })}
                  </div>
                </div>
              )}
              <TicketsFields value={form.tickets} onChange={v => update('tickets', v)} labelStyle={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em' }} inputStyle={inputStyle} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>{fieldLabel('Merch')}<button onClick={addMerchItem} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '3px 10px', cursor: 'pointer', fontFamily: "'DM Mono',monospace" }}>+ Add item</button></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(form.merch || []).map((m, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div style={{ flex: 1, position: 'relative' }}>
                      <select value={merchCategories.includes(m.item) ? m.item : '__custom__'} onChange={e => updateMerch(i, 'item', e.target.value)} style={{ ...inputStyle, width: '100%', appearance: 'none', paddingRight: 24 }}>
                        {merchCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        <option value='__custom__'>Custom…</option>
                      </select>
                      <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 10, pointerEvents: 'none' }}>▾</span>
                    </div>
                    {(!merchCategories.includes(m.item) || m.item === '') && <input value={m.item === '__custom__' ? '' : m.item} placeholder="Custom item…" onChange={e => updateMerch(i, 'item', e.target.value)} onBlur={e => { const v = e.target.value.trim(); if (v && !merchCategories.some(c => c.toLowerCase() === v.toLowerCase())) setPendingTag({ value: v, settingsKey: 'merchCategories', label: 'merch tags' }); }} style={{ ...inputStyle, flex: 1 }} autoFocus />}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ color: 'var(--text-muted)', fontSize: 12 }}>€</span><input type="number" value={m.price} placeholder="0" onChange={e => updateMerch(i, 'price', e.target.value)} style={{ ...inputStyle, width: 70 }} /></div>
                    <button onClick={() => removeMerch(i)} style={{ background: 'none', border: 'none', color: '#4a6a5a', fontSize: 16, cursor: 'pointer', padding: 0 }}>×</button>
                  </div>
                ))}
              </div>
            </>
          );
          const experienceContent = (() => {
            const pill = (label, active, onClick, isRemove) => (
              <button key={label} onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: active ? '#a78bfa' : '#0c0c14', color: active ? '#0c0c14' : '#6b6a8f', border: `1px solid ${active ? '#a78bfa' : '#2e2e50'}`, fontWeight: active ? 700 : 400, flexShrink: 0 }}>
                {label}{isRemove && <span style={{ fontSize: 13, lineHeight: 1, marginLeft: 2 }}>×</span>}
              </button>
            );
            const groupedFriends = new Set((settings.friendGroups || []).flatMap(g => g.friends));
            const pinnedFriends = recentFriends.filter(n => !groupedFriends.has(n));
            const extraSelected = form.friends.filter(n => !pinnedFriends.includes(n) && !groupedFriends.has(n));
            const pickerFriends = allFriendChoices.filter(n => !pinnedFriends.includes(n) && !groupedFriends.has(n));
            return (
              <>
                <div style={{ marginBottom: 16 }}>{fieldLabel('Rating')}<StarRating value={form.rating} onChange={v => update('rating', v)} max={settings.ratingSystem || 5} /></div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: showFriendPicker ? 10 : 0 }}>
                  {pill('solo', form.solo, () => setForm(f => ({ ...f, solo: !f.solo, friends: [] })))}
                  {(settings.friendGroups || []).map((g, i) => { const active = g.friends.every(f => form.friends.includes(f)); return <button key={i} onClick={() => setForm(f => ({ ...f, friends: [...new Set([...f.friends, ...g.friends])], solo: false }))} style={{ padding: '5px 12px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: active ? '#818cf8' : '#0c0c14', color: active ? '#0c0c14' : '#6b6a8f', border: `1px solid ${active ? '#818cf8' : '#2e2e50'}`, fontWeight: active ? 700 : 400, flexShrink: 0 }}>{g.name}</button>; })}
                  {pinnedFriends.map(name => pill(name, form.friends.includes(name), () => toggleFriend(name)))}
                  {extraSelected.map(name => pill(name, true, () => toggleFriend(name), true))}
                  <button onClick={() => setShowFriendPicker(s => !s)} style={{ padding: '5px 12px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: showFriendPicker ? '#2a4a3a' : '#0c0c14', color: '#a78bfa', border: '1px solid #2a4a3a', fontWeight: 700, flexShrink: 0 }}>other +</button>
                </div>
                {showFriendPicker && (
                  <div style={{ background: '#0e0e1a', border: '1px solid #1f1f35', borderRadius: 10, padding: '12px' }}>
                    {pickerFriends.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{pickerFriends.map(name => <button key={name} onClick={() => toggleFriend(name)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: form.friends.includes(name) ? '#a78bfa' : '#13131f', color: form.friends.includes(name) ? '#0c0c14' : '#6b6a8f', border: `1px solid ${form.friends.includes(name) ? '#a78bfa' : '#2e2e50'}`, fontWeight: form.friends.includes(name) ? 700 : 400 }}>{name}</button>)}</div>}
                    <div style={{ display: 'flex', gap: 8 }}><input value={friendInput} onChange={e => setFriendInput(e.target.value)} onKeyDown={e => e.key==='Enter' && addCustomFriend()} placeholder="Add new friend…" style={{ ...inputStyle, flex: 1 }} /><button onClick={addCustomFriend} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '0 12px', cursor: 'pointer' }}>+</button></div>
                  </div>
                )}
              </>
            );
          })();
          if (!isFest && !showDetails) return (
            <>
              <ConcertSearch key={chosenStatus} mode={chosenStatus === 'past' ? 'past' : 'upcoming'} initialCountry={settings.defaultCountry || ''} concerts={concerts} onChoose={c=>setForm(f=>({
                ...f,
                ...Object.fromEntries(['artist','date','venue','city','country','tour','timeZone'].filter(key=>c[key]).map(key=>[key,c[key]])),
                ...(c.discovery ? {discovery:c.discovery,ticketSaleAt:c.ticketSaleAt||f.ticketSaleAt,ticketSaleLink:c.ticketSaleLink||f.ticketSaleLink,ticketOptions:mergeTicketOptions(f.ticketOptions,c.ticketOptions),type:c.type} : {}),
                ...(c.songs?.length && !f.setlist?.length ? {setlist:c.songs,setlistSource:c.url||''} : {}),
                attendanceMode:'in_person',
              }))} />
              {card(form.wishlist ? 'Want to go' : quickUpcoming ? 'Upcoming show' : 'Show details', <>
                <button onClick={() => update('wishlist', !form.wishlist)} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: `1px solid ${form.wishlist ? '#34d399' : '#1f1f35'}`, borderRadius: 8, padding: '8px 12px', cursor: 'pointer', marginBottom: 12, textAlign: 'left' }}>
                  <span style={{ width: 16, height: 16, borderRadius: 4, border: `2px solid ${form.wishlist ? '#34d399' : '#3d3564'}`, background: form.wishlist ? '#34d399' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 10, color: '#0c0c14', lineHeight: 1 }}>{form.wishlist ? '✓' : ''}</span>
                  <span style={{ fontSize: 12, color: form.wishlist ? '#34d399' : '#6b6a8f', fontFamily: "'DM Mono', monospace" }}>No tickets yet — save as "want to go"</span>
                </button>
                <div style={{ marginBottom: 10, position: 'relative' }}>
                  {fieldLabel('Artist *')}
                  <input {...fieldProps('artist')} value={form.artist} onChange={e => handleArtistChange(e.target.value)} onBlur={() => setTimeout(() => setArtistSuggestions([]), 150)} placeholder="Artist name" style={errors.artist ? errStyle : inputStyle} />
                  {artistSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{artistSuggestions.map(a => <button key={a} onMouseDown={() => selectArtist(a)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{a}</button>)}</div>}
                </div>
                {(form.wishlist || quickUpcoming) ? (
                  <div style={{ marginBottom: 10 }}>{fieldLabel(form.wishlist ? 'Date (if known)' : 'Date *')}<input type="date" {...fieldProps('date')} value={form.date} onChange={e => update('date', e.target.value)} style={errors.date ? errStyle : inputStyle} /></div>
                ) : (
                  <div className="date-rating-box">
                    <div className={`date-rating${settings.ratingSystem === 10 ? ' ten-stars' : ''}`}>
                      <div>{fieldLabel(form.wishlist ? 'Date (optional)' : 'Date *')}<input type="date" {...fieldProps('date')} value={form.date} onChange={e => update('date', e.target.value)} style={errors.date ? errStyle : inputStyle} /></div>
                      <div>{fieldLabel('Rating')}<div style={{ minHeight: 36, display: 'flex', alignItems: 'center' }}><StarRating value={form.rating} onChange={v => update('rating', v)} max={settings.ratingSystem || 5} /></div></div>
                    </div>
                  </div>
                )}
                {!form.wishlist && !quickUpcoming && <>
                <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                  <input value={sfUrl} onChange={e => setSfUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && fillFromSetlistUrl()} placeholder="✨ Paste setlist.fm link to auto-fill…" style={{ ...inputStyle, flex: 1 }} />
                  <button onClick={fillFromSetlistUrl} disabled={!sfUrl.trim() || sfStatus === 'loading'} style={{ background: 'none', border: '1px solid #3d3564', borderRadius: 8, color: sfUrl.trim() ? '#a78bfa' : '#2e2e4a', fontSize: 12, padding: '0 14px', cursor: sfUrl.trim() ? 'pointer' : 'default', fontFamily: "'DM Mono', monospace" }}>{sfStatus === 'loading' ? '…' : 'Fill'}</button>
                </div>
                {sfMsg && <div style={{ fontSize: 10, color: sfStatus === 'error' ? '#f87171' : '#4ade80', fontFamily: "'DM Mono', monospace", marginBottom: 8, textAlign: 'center' }}>{sfMsg}</div>}
                <div style={{ height: 8 }} />
                {form.artist && form.date && (
                  <a href={`https://www.setlist.fm/search?query=${encodeURIComponent(form.artist)}+${form.date.slice(0,4)}`} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', marginBottom: 10, background: 'none', border: '1px solid #3d3564', borderRadius: 8, color: '#a78bfa', fontSize: 12, padding: '8px', textDecoration: 'none', fontFamily: "'DM Mono', monospace", boxSizing: 'border-box' }}>
                    Find on setlist.fm ↗
                  </a>
                )}
                <button disabled={!form.artist || !form.date || sfStatus === 'loading'} onClick={autoFillFromSearch} style={{ width: '100%', marginBottom: 12, background: 'none', border: '1px dashed #3d3564', borderRadius: 8, color: (!form.artist || !form.date) ? '#2e2e4a' : '#a78bfa', fontSize: 12, padding: '8px', cursor: (!form.artist || !form.date) ? 'default' : 'pointer', fontFamily: "'DM Mono', monospace" }}>{sfStatus === 'loading' ? 'Searching setlist.fm…' : '✨ Auto-fill from setlist.fm (artist + date)'}</button>
                </>}
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <button onClick={() => update('attendanceMode', 'in_person')} style={{ flex: 1, padding: '7px', borderRadius: 8, fontSize: 12, cursor: 'pointer', background: form.attendanceMode !== 'online' ? '#1a1a30' : '#0c0c14', border: `1px solid ${form.attendanceMode !== 'online' ? '#a78bfa' : '#2e2e50'}`, color: form.attendanceMode !== 'online' ? '#a78bfa' : '#6b6a8f', fontWeight: form.attendanceMode !== 'online' ? 700 : 400 }}>📍 In person</button>
                  <button onClick={() => update('attendanceMode', 'online')} style={{ flex: 1, padding: '7px', borderRadius: 8, fontSize: 12, cursor: 'pointer', background: form.attendanceMode === 'online' ? '#0a2a30' : '#0c0c14', border: `1px solid ${form.attendanceMode === 'online' ? ONLINE_COLOR : '#2e2e50'}`, color: form.attendanceMode === 'online' ? ONLINE_COLOR : '#6b6a8f', fontWeight: form.attendanceMode === 'online' ? 700 : 400 }}>💻 Online</button>
                </div>
                {form.attendanceMode === 'online' && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                      {[{ id: 'concert', label: 'Concert' }, { id: 'fanmeeting', label: 'Fanmeeting' }].map(t => (
                        <button key={t.id} onClick={() => update('onlineType', t.id)} style={{ flex: 1, padding: '6px', borderRadius: 8, fontSize: 12, cursor: 'pointer', background: (form.onlineType || 'concert') === t.id ? '#0a2a30' : '#0c0c14', border: `1px solid ${(form.onlineType || 'concert') === t.id ? ONLINE_COLOR : '#2e2e50'}`, color: (form.onlineType || 'concert') === t.id ? ONLINE_COLOR : '#6b6a8f', fontWeight: (form.onlineType || 'concert') === t.id ? 700 : 400 }}>{t.label}</button>
                      ))}
                    </div>
                    <input aria-label="Platform (optional)" value={form.platform || ''} onChange={e => update('platform', e.target.value)} placeholder="Platform (optional)" style={inputStyle} />
                  </div>
                )}
{!form.wishlist && form.attendanceMode !== 'online' && <>
                {fieldLabel('Venue *')}
                {!form.venue && <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:8}}>{frequentVenues(concerts).map(name => <button type="button" key={name} onClick={()=>selectVenue(name)} style={{background:'#1a1a30',color:'#c4c2f0',border:'1px solid #3d3564',borderRadius:8,padding:'6px 10px'}}>↳ {name}</button>)}</div>}
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <input {...fieldProps('venue')} value={form.venue} onChange={e => handleVenueChange(e.target.value)} onBlur={() => setTimeout(() => setVenueSuggestions([]), 150)} placeholder="Venue name" style={errors.venue ? errStyle : inputStyle} />
                  {venueSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{venueSuggestions.map(v => <button key={v} onMouseDown={() => selectVenue(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{venueBook[v]?.city ? ` · ${venueBook[v].city}` : ''}</span></button>)}</div>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  <div style={{ position: 'relative' }}>{fieldLabel('City *')}<input {...fieldProps('city')} value={form.city} onChange={e => handleCityChange(e.target.value)} onBlur={() => setTimeout(() => setCitySuggestions([]), 150)} placeholder="City" style={errors.city ? errStyle : inputStyle} />{citySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{citySuggestions.map(v => <button key={v} onMouseDown={() => selectCity(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{cityBook[v] ? ` · ${cityBook[v]}` : ''}</span></button>)}</div>}</div>
                  <div style={{ position: 'relative' }}>{fieldLabel('Country *')}<input {...fieldProps('country')} value={form.country} onChange={e => handleCountryChange(e.target.value)} onBlur={() => setTimeout(() => setCountrySuggestions([]), 150)} placeholder="Country" style={errors.country ? errStyle : inputStyle} />{countrySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{countrySuggestions.map(v => <button key={v} onMouseDown={() => selectCountry(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}</button>)}</div>}</div>
                </div>
                </>}
                {form.wishlist ? null : quickUpcoming
                  ? <div style={{ fontSize: 11, color: '#38bdf8', fontFamily: "'DM Mono', monospace", textAlign: 'center', padding: '8px 0' }}>📅 upcoming show — rating & extras unlock after the date</div>
                  : <>
                    {fieldLabel('Went with')}
                    {experienceContent}
                  </>}
                <button onClick={() => setShowDetails(true)} style={{ width: '100%', marginTop: 14, minHeight: 40, borderRadius: 8, border: '1px solid #2e2e50', background: 'none', color: '#a78bfa', cursor: 'pointer', fontSize: 12, fontFamily: "'DM Mono', monospace" }}>More details</button>
              </>)}
                {/* Ticket sale info */}
                <div style={{ borderTop: '1px solid #1a1a2e', marginTop: 12, paddingTop: 12 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Ticket sale</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                    <div>{fieldLabel('Date')}<input type="date" value={(form.ticketSaleAt||'').slice(0,10)} onChange={e => update('ticketSaleAt', e.target.value ? e.target.value + (form.ticketSaleAt?.slice(10)||'T10:00') : '')} style={inputStyle} /></div>
                    <div>{fieldLabel('Time')}<input type="time" value={(form.ticketSaleAt||'').slice(11,16)||'10:00'} onChange={e => update('ticketSaleAt', (form.ticketSaleAt||new Date().toISOString().slice(0,10))?.slice(0,10) + 'T' + e.target.value)} style={inputStyle} /></div>
                  </div>
                  <input value={form.ticketSaleLink||''} onChange={e => update('ticketSaleLink', e.target.value)} placeholder="Ticket link (optional)" style={{ ...inputStyle, marginBottom: 8 }} />
                  <input aria-label="Note (optional)" value={form.ticketSaleNote||''} onChange={e => update('ticketSaleNote', e.target.value)} placeholder="Note (e.g. presale code, queue link…)" style={{ ...inputStyle, marginBottom: 8 }} />
                </div>
            </>
          );
          if (isFest && !showDetails) return (
            <>
              {card(form.wishlist ? 'Want to go' : quickUpcoming ? 'Upcoming festival' : 'Festival details', <>
                <button onClick={() => update('wishlist', !form.wishlist)} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: `1px solid ${form.wishlist ? '#34d399' : '#1f1f35'}`, borderRadius: 8, padding: '8px 12px', cursor: 'pointer', marginBottom: 12, textAlign: 'left' }}>
                  <span style={{ width: 16, height: 16, borderRadius: 4, border: `2px solid ${form.wishlist ? '#34d399' : '#3d3564'}`, background: form.wishlist ? '#34d399' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 10, color: '#0c0c14', lineHeight: 1 }}>{form.wishlist ? '✓' : ''}</span>
                  <span style={{ fontSize: 12, color: form.wishlist ? '#34d399' : '#6b6a8f', fontFamily: "'DM Mono', monospace" }}>No tickets yet — save as "want to go"</span>
                </button>
                <div style={{ marginBottom: 10, position: 'relative' }}>
                  {fieldLabel('Festival name *')}
                  <input {...fieldProps('artist')} value={form.artist} onChange={e => handleArtistChange(e.target.value)} onBlur={() => setTimeout(() => setArtistSuggestions([]), 150)} placeholder="Festival name" style={errors.artist ? errStyle : inputStyle} />
                  {artistSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{artistSuggestions.map(a => <button key={a} onMouseDown={() => selectArtist(a)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{a}</button>)}</div>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                  <div>{fieldLabel('Start date *')}<input type="date" {...fieldProps('date')} value={form.date} onChange={e => update('date', e.target.value)} style={errors.date ? errStyle : inputStyle} /></div>
                  <div>{fieldLabel('End date')}<input type="date" value={form.endDate || ''} onChange={e => update('endDate', e.target.value)} style={inputStyle} /></div>
                </div>
                {fieldLabel('Festival site *')}
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <input {...fieldProps('venue')} value={form.venue} onChange={e => handleVenueChange(e.target.value)} onBlur={() => setTimeout(() => setVenueSuggestions([]), 150)} placeholder="Festival site / grounds" style={errors.venue ? errStyle : inputStyle} />
                  {venueSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{venueSuggestions.map(v => <button key={v} onMouseDown={() => selectVenue(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{venueBook[v]?.city ? ` · ${venueBook[v].city}` : ''}</span></button>)}</div>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  <div style={{ position: 'relative' }}>{fieldLabel('City *')}<input {...fieldProps('city')} value={form.city} onChange={e => handleCityChange(e.target.value)} onBlur={() => setTimeout(() => setCitySuggestions([]), 150)} placeholder="City" style={errors.city ? errStyle : inputStyle} />{citySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{citySuggestions.map(v => <button key={v} onMouseDown={() => selectCity(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{cityBook[v] ? ` · ${cityBook[v]}` : ''}</span></button>)}</div>}</div>
                  <div style={{ position: 'relative' }}>{fieldLabel('Country *')}<input {...fieldProps('country')} value={form.country} onChange={e => handleCountryChange(e.target.value)} onBlur={() => setTimeout(() => setCountrySuggestions([]), 150)} placeholder="Country" style={errors.country ? errStyle : inputStyle} />{countrySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{countrySuggestions.map(v => <button key={v} onMouseDown={() => selectCountry(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}</button>)}</div>}</div>
                </div>
                {form.wishlist ? null : quickUpcoming
                  ? <div style={{ fontSize: 11, color: '#38bdf8', fontFamily: "'DM Mono', monospace", textAlign: 'center', padding: '8px 0' }}>📅 upcoming festival — acts & extras unlock after the date</div>
                  : <>
                    {fieldLabel('Went with')}
                    {experienceContent}
                  </>}
                <button onClick={() => setShowDetails(true)} style={{ width: '100%', marginTop: 14, minHeight: 40, borderRadius: 8, border: '1px solid #2e2e50', background: 'none', color: '#a78bfa', cursor: 'pointer', fontSize: 12, fontFamily: "'DM Mono', monospace" }}>{form.wishlist ? 'Add lineup (optional)' : 'More details (acts, money, notes…)'}</button>
              </>)}
            </>
          );
          if (isFest) return (
            <>
              {card('Festival', <>
                {fieldLabel('Festival name *')}
                <div style={{ marginBottom: 10, position: 'relative' }}>
                  <input {...fieldProps('artist')} value={form.artist} onChange={e => handleArtistChange(e.target.value)} onBlur={() => setTimeout(() => setArtistSuggestions([]), 150)} placeholder="Festival name" style={{ ...(errors.artist ? errStyle : inputStyle) }} />
                  {artistSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{artistSuggestions.map(a => <button key={a} onMouseDown={() => selectArtist(a)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{a}</button>)}</div>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                  <div>{fieldLabel('Start date *')}<input type="date" {...fieldProps('date')} value={form.date} onChange={e => update('date', e.target.value)} style={errors.date ? errStyle : inputStyle} /></div>
                  <div>{fieldLabel('End date')}<input type="date" value={form.endDate || ''} onChange={e => update('endDate', e.target.value)} style={inputStyle} /></div>
                </div>
                {fieldLabel('Edition / year')}
                <input aria-label="e.g. Lowlands 2024 (optional)" value={form.tour} onChange={e => update('tour', e.target.value)} placeholder="e.g. Lowlands 2024 (optional)" style={inputStyle} />
              </>)}
              {card('Location', <>
                {(settings.savedVenues || []).length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{(settings.savedVenues || []).map((v, i) => { const active = form.venue === v.name && form.city === v.city && form.country === v.country; return <button key={i} onClick={() => setForm(f => ({ ...f, venue: v.name, city: v.city, country: v.country }))} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: active ? '#a78bfa' : '#0c0c14', color: active ? '#0c0c14' : '#6b6a8f', border: `1px solid ${active ? '#a78bfa' : '#2e2e50'}`, fontWeight: active ? 700 : 400 }}>{v.name}</button>; })}</div>}
                {fieldLabel('Festival grounds')}
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <input {...fieldProps('venue')} value={form.venue} onChange={e => handleVenueChange(e.target.value)} onBlur={() => setTimeout(() => setVenueSuggestions([]), 150)} placeholder="Festival site / grounds" style={errors.venue ? errStyle : inputStyle} />
                  {venueSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{venueSuggestions.map(v => <button key={v} onMouseDown={() => selectVenue(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{venueBook[v]?.city ? ` · ${venueBook[v].city}` : ''}</span></button>)}</div>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ position: 'relative' }}>{fieldLabel('City *')}<input {...fieldProps('city')} value={form.city} onChange={e => handleCityChange(e.target.value)} onBlur={() => setTimeout(() => setCitySuggestions([]), 150)} placeholder="City" style={errors.city ? errStyle : inputStyle} />{citySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{citySuggestions.map(v => <button key={v} onMouseDown={() => selectCity(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{cityBook[v] ? ` · ${cityBook[v]}` : ''}</span></button>)}</div>}</div>
                  <div style={{ position: 'relative' }}>{fieldLabel('Country *')}<input {...fieldProps('country')} value={form.country} onChange={e => handleCountryChange(e.target.value)} onBlur={() => setTimeout(() => setCountrySuggestions([]), 150)} placeholder="Country" style={errors.country ? errStyle : inputStyle} />{countrySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{countrySuggestions.map(v => <button key={v} onMouseDown={() => selectCountry(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}</button>)}</div>}</div>
                </div>
              </>)}
              {foldCard('Acts seen', <FestivalActsSection acts={form.acts || []} onChange={v => update('acts', v)} startDate={form.date} endDate={form.endDate} ratingMax={settings.ratingSystem || 5} allArtists={allArtists} />, (form.acts || []).length > 0)}
              {!form.wishlist && !quickUpcoming && foldCard('Your experience', experienceContent, !!(form.rating || form.seenAs !== 'Headliner'))}
              {foldCard('Financial', financialContent, !!((form.tickets || []).length || (form.merch || []).length))}
              {foldCard('Notes', <textarea value={form.notes} onChange={e => update('notes', e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} placeholder="Any notes..." />, !!form.notes)}
            </>
          );

          return (
            <>
              {card('Show', <>
                <div style={{ marginBottom: 10, position: 'relative' }}>
                  {fieldLabel('Artist *')}
                  <input {...fieldProps('artist')} value={form.artist} onChange={e => handleArtistChange(e.target.value)} onBlur={() => setTimeout(() => setArtistSuggestions([]), 150)} placeholder="Artist name" style={errors.artist ? errStyle : inputStyle} />
                  {artistSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{artistSuggestions.map(a => <button key={a} onMouseDown={() => selectArtist(a)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{a}</button>)}</div>}
                </div>
                <div style={{ marginBottom: 10 }}>
                  {fieldLabel(form.wishlist ? 'Date (optional)' : 'Date *')}
                  <input type="date" {...fieldProps('date')} value={form.date} onChange={e => update('date', e.target.value)} style={errors.date ? errStyle : inputStyle} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <button
                    disabled={!form.artist || !form.date || sfStatus === 'loading'}
                    onClick={autoFillFromSearch}
                    style={{ width: '100%', background: 'none', border: '1px dashed #3d3564', borderRadius: 8, color: (!form.artist || !form.date) ? '#2e2e4a' : '#a78bfa', fontSize: 12, padding: '8px', cursor: (!form.artist || !form.date) ? 'default' : 'pointer', fontFamily: "'DM Mono', monospace" }}>
                    {sfStatus === 'loading' ? 'Searching setlist.fm…' : '✨ Auto-fill from setlist.fm'}
                  </button>
                  {sfMsg && <div style={{ fontSize: 10, color: sfStatus === 'error' ? '#f87171' : '#4ade80', fontFamily: "'DM Mono', monospace", marginTop: 4, textAlign: 'center' }}>{sfMsg}</div>}
                </div>
                {fieldLabel('Tour')}
                <input aria-label="Tour name (optional)" value={form.tour} onChange={e => update('tour', e.target.value)} placeholder="Tour name (optional)" style={inputStyle} />
              </>)}
              {card('Way of attending', <>
                <div style={{ display: 'flex', gap: 8, marginBottom: form.attendanceMode === 'online' ? 12 : 0 }}>
                  <button onClick={() => update('attendanceMode', 'in_person')} style={{ flex: 1, padding: '8px', borderRadius: 8, fontSize: 13, cursor: 'pointer', background: form.attendanceMode !== 'online' ? '#1a1a30' : '#0c0c14', border: `1px solid ${form.attendanceMode !== 'online' ? '#a78bfa' : '#2e2e50'}`, color: form.attendanceMode !== 'online' ? '#a78bfa' : '#6b6a8f', fontWeight: form.attendanceMode !== 'online' ? 700 : 400 }}>📍 In person</button>
                  <button onClick={() => update('attendanceMode', 'online')} style={{ flex: 1, padding: '8px', borderRadius: 8, fontSize: 13, cursor: 'pointer', background: form.attendanceMode === 'online' ? '#0a2a30' : '#0c0c14', border: `1px solid ${form.attendanceMode === 'online' ? ONLINE_COLOR : '#2e2e50'}`, color: form.attendanceMode === 'online' ? ONLINE_COLOR : '#6b6a8f', fontWeight: form.attendanceMode === 'online' ? 700 : 400 }}>💻 Online</button>
                </div>
                {form.attendanceMode === 'online' && (
                  <>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                      {[{ id: 'concert', label: 'Concert' }, { id: 'fanmeeting', label: 'Fanmeeting' }].map(t => (
                        <button key={t.id} onClick={() => update('onlineType', t.id)} style={{ flex: 1, padding: '7px', borderRadius: 8, fontSize: 12, cursor: 'pointer', background: (form.onlineType || 'concert') === t.id ? '#0a2a30' : '#0c0c14', border: `1px solid ${(form.onlineType || 'concert') === t.id ? ONLINE_COLOR : '#2e2e50'}`, color: (form.onlineType || 'concert') === t.id ? ONLINE_COLOR : '#6b6a8f', fontWeight: (form.onlineType || 'concert') === t.id ? 700 : 400 }}>{t.label}</button>
                      ))}
                    </div>
                    {fieldLabel('Platform')}
                    <input aria-label="e.g. Beyond Live, Netflix, Weverse… (optional)" value={form.platform || ''} onChange={e => update('platform', e.target.value)} placeholder="e.g. Beyond Live, Netflix, Weverse… (optional)" style={inputStyle} />
                  </>
                )}
              </>)}
              {form.attendanceMode !== 'online' && card('Venue', <>
                {(settings.savedVenues || []).length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{(settings.savedVenues || []).map((v, i) => { const active = form.venue===v.name && form.city===v.city && form.country===v.country; return <button key={i} onClick={() => setForm(f => ({ ...f, venue: v.name, room: v.room||f.room, city: v.city, country: v.country }))} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: active ? '#a78bfa' : '#0c0c14', color: active ? '#0c0c14' : '#6b6a8f', border: `1px solid ${active ? '#a78bfa' : '#2e2e50'}`, fontWeight: active ? 700 : 400 }}>{v.name}{v.room ? ` · ${v.room}` : ''}</button>; })}</div>}
                {fieldLabel('Venue name *')}
                <div style={{ position: 'relative', marginBottom: 8 }}>
                  <input {...fieldProps('venue')} value={form.venue} onChange={e => handleVenueChange(e.target.value)} onBlur={() => setTimeout(() => setVenueSuggestions([]), 150)} placeholder="Venue name" style={errors.venue ? errStyle : inputStyle} />
                  {venueSuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{venueSuggestions.map(v => <button key={v} onMouseDown={() => selectVenue(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{venueBook[v]?.city ? ` · ${venueBook[v].city}` : ''}</span></button>)}</div>}
                </div>
                <input value={form.room} onChange={e => update('room', e.target.value)} placeholder="Room / stage (optional)" style={{ ...inputStyle, marginBottom: 8 }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  <div style={{ position: 'relative' }}>{fieldLabel('City *')}<input {...fieldProps('city')} value={form.city} onChange={e => handleCityChange(e.target.value)} onBlur={() => setTimeout(() => setCitySuggestions([]), 150)} placeholder="City" style={errors.city ? errStyle : inputStyle} />{citySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{citySuggestions.map(v => <button key={v} onMouseDown={() => selectCity(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}<span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{cityBook[v] ? ` · ${cityBook[v]}` : ''}</span></button>)}</div>}</div>
                  <div style={{ position: 'relative' }}>{fieldLabel('Country *')}<input {...fieldProps('country')} value={form.country} onChange={e => handleCountryChange(e.target.value)} onBlur={() => setTimeout(() => setCountrySuggestions([]), 150)} placeholder="Country" style={errors.country ? errStyle : inputStyle} />{countrySuggestions.length > 0 && <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 8, zIndex: 200, overflow: 'hidden', marginTop: 2 }}>{countrySuggestions.map(v => <button key={v} onMouseDown={() => selectCountry(v)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: 'none', border: 'none', borderBottom: '1px solid #2e2e50', color: '#c4c2f0', cursor: 'pointer', fontSize: 13 }}>{v}</button>)}</div>}</div>
                </div>
                {fieldLabel('Venue size')}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>{(settings.venueSizes||[]).map(vs => <button key={vs} onClick={() => update('venueSize', form.venueSize===vs ? null : vs)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: form.venueSize===vs ? '#a78bfa' : '#0c0c14', color: form.venueSize===vs ? '#0c0c14' : '#6b6a8f', border: `1px solid ${form.venueSize===vs ? '#a78bfa' : '#2e2e50'}`, fontWeight: form.venueSize===vs ? 700 : 400 }}>{vs}</button>)}<AddNewTagPill onAdd={v => { update('venueSize', v); setPendingTag({ value: v, settingsKey: 'venueSizes', label: 'venue sizes' }); }} /></div>
              </>)}
              {foldCard('Lineup & genre', <>
                {fieldLabel('Seen as')}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 14 }}>{['Headliner','Support','Guest'].map(opt => <button key={opt} onClick={() => update('seenAs', form.seenAs===opt ? null : opt)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: form.seenAs===opt ? '#a78bfa' : '#0c0c14', color: form.seenAs===opt ? '#0c0c14' : '#6b6a8f', border: `1px solid ${form.seenAs===opt ? '#a78bfa' : '#2e2e50'}`, fontWeight: form.seenAs===opt ? 700 : 400 }}>{opt}</button>)}</div>
                {fieldLabel('Support acts')}
                {form.support.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>{form.support.map(s => { const name = getSupportName(s); const role = getSupportRole(s); const toggleRole = () => setForm(f => ({ ...f, support: f.support.map(x => getSupportName(x)===name ? { name, role: getSupportRole(x)==='guest' ? 'support' : 'guest' } : x) })); return <span key={name} style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#1a1a30', border: '1px solid #2e2e50', borderRadius: 99, padding: '3px 10px', fontSize: 12, color: '#a78bfa' }}>{name}<button onClick={toggleRole} style={{ fontSize: 9, color: role==='guest' ? '#f472b6' : '#4a4870', fontFamily: "'DM Mono',monospace", padding: '1px 4px', background: role==='guest' ? '#1a1030' : 'none', borderRadius: 99, border: `1px solid ${role==='guest' ? '#f472b6' : '#2e2e50'}`, cursor: 'pointer', lineHeight: 1.4 }}>{role}</button><button onClick={() => setForm(f => ({ ...f, support: f.support.filter(x => getSupportName(x)!==name) }))} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, padding: 0, lineHeight: 1 }}>×</button></span>; })}</div>}
                <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>{['support','guest'].map(r => <button key={r} onClick={() => setSupportRole(r)} style={{ padding: '3px 10px', borderRadius: 99, fontSize: 11, cursor: 'pointer', background: supportRole===r ? '#a78bfa' : '#0c0c14', color: supportRole===r ? '#0c0c14' : '#6b6a8f', border: `1px solid ${supportRole===r ? '#a78bfa' : '#2e2e50'}`, fontWeight: supportRole===r ? 700 : 400, fontFamily: "'DM Mono',monospace" }}>{r}</button>)}</div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}><input value={supportInput} onChange={e => setSupportInput(e.target.value)} onKeyDown={e => e.key==='Enter' && addSupport()} placeholder="Add support act..." style={{ ...inputStyle, flex: 1 }} /><button onClick={addSupport} style={{ background: 'none', border: '1px solid #2a4a3a', borderRadius: 6, color: '#a78bfa', fontSize: 11, padding: '0 12px', cursor: 'pointer' }}>+</button></div>
                {fieldLabel('Genre')}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 12 }}>{(settings.genres||[]).map(g => <button key={g} onClick={()=>{ const cur=getGenres(form); const next=cur.includes(g)?cur.filter(x=>x!==g):[...cur,g]; update('genre', next.length===0?null:next.length===1?next[0]:next); }} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: getGenres(form).includes(g) ? '#a78bfa' : '#0c0c14', color: getGenres(form).includes(g) ? '#0c0c14' : '#6b6a8f', border: `1px solid ${getGenres(form).includes(g) ? '#a78bfa' : '#2e2e50'}`, fontWeight: getGenres(form).includes(g) ? 700 : 400 }}>{g}</button>)}<AddNewTagPill onAdd={v => { const cur=getGenres(form); update('genre', [...cur, v]); setPendingTag({ value: v, settingsKey: 'genres', label: 'genres' }); }} /></div>
                {!isFest && (
                  <>
                    {fieldLabel('Subgenre')}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 12 }}>{(settings.subgenres||[]).map(g => <button key={g} onClick={()=>update('subgenre', form.subgenre===g ? null : g)} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: form.subgenre===g ? '#38bdf8' : '#0c0c14', color: form.subgenre===g ? '#0c0c14' : '#6b6a8f', border: `1px solid ${form.subgenre===g ? '#38bdf8' : '#2e2e50'}`, fontWeight: form.subgenre===g ? 700 : 400 }}>{g}</button>)}<AddNewTagPill accentColor="#38bdf8" onAdd={v => { update('subgenre', v); setPendingTag({ value: v, settingsKey: 'subgenres', label: 'subgenres' }); }} /></div>
                    {fieldLabel('Language')}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 12 }}>{(() => { const langs = Array.isArray(form.language) ? form.language : form.language ? [form.language] : []; return (settings.languages||[]).map(l => { const on = langs.includes(l); return <button key={l} onClick={()=>update('language', on ? langs.filter(x=>x!==l) : [...langs, l])} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: on ? '#a78bfa' : '#0c0c14', color: on ? '#0c0c14' : '#6b6a8f', border: `1px solid ${on ? '#a78bfa' : '#2e2e50'}`, fontWeight: on ? 700 : 400 }}>{l}</button>; }); })()}<AddNewTagPill onAdd={v => { const langs = Array.isArray(form.language) ? form.language : form.language ? [form.language] : []; update('language', [...langs, v]); setPendingTag({ value: v, settingsKey: 'languages', label: 'languages' }); }} /></div>
                  </>
                )}
                {fieldLabel('Tags')}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 12 }}>{(settings.showTags || ['Cried']).map(t => { const on = (form.tags || []).includes(t); return <button key={t} onClick={() => update('tags', on ? (form.tags || []).filter(x => x !== t) : [...(form.tags || []), t])} style={{ padding: '4px 10px', borderRadius: 99, fontSize: 12, cursor: 'pointer', background: on ? '#f472b6' : '#0c0c14', color: on ? '#0c0c14' : '#6b6a8f', border: `1px solid ${on ? '#f472b6' : '#2e2e50'}`, fontWeight: on ? 700 : 400 }}>{t}</button>; })}<AddNewTagPill accentColor="#f472b6" onAdd={v => { update('tags', [...(form.tags || []), v]); setPendingTag({ value: v, settingsKey: 'showTags', label: 'tags' }); }} /></div>
                {(() => {
                  const favoriteCount = concerts.filter(c => c.favorite).length;
                  const atLimit = favoriteCount >= 5 && !form.favorite;
                  return (
                    <button onClick={() => !atLimit && update('favorite', !form.favorite)} disabled={atLimit} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: `1px solid ${form.favorite ? '#facc15' : '#2e2e50'}`, borderRadius: 8, padding: '8px 12px', cursor: atLimit ? 'default' : 'pointer', opacity: atLimit ? 0.5 : 1 }}>
                      <span style={{ fontSize: 14, color: form.favorite ? '#facc15' : '#6b6a8f' }}>★</span>
                      <span style={{ fontSize: 12, color: form.favorite ? '#facc15' : '#6b6a8f', fontFamily: "'DM Mono', monospace" }}>
                        {form.favorite ? 'One of your all-time favorites' : atLimit ? "All-time faves are full (5/5) — remove one first" : 'Mark as an all-time favorite'}
                      </span>
                    </button>
                  );
                })()}
              </>)}
              {!form.wishlist && !quickUpcoming && foldCard('Your experience', experienceContent, !!(form.rating || form.seenAs !== 'Headliner'))}
              {foldCard('Financial', financialContent, !!((form.tickets || []).length || (form.merch || []).length))}
              {foldCard('Notes', <textarea value={form.notes} onChange={e => update('notes', e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} placeholder="Any notes..." />, !!form.notes)}
            </>
          );
        })()}
        {editorTab === 'show' && !form.wishlist && <ShowMemberLineups concert={form} settings={settings} editing
          onChange={lineups => update('memberLineups', lineups)} />}

        </div>
      </div>
      {pendingTag && (
        <SaveTagPrompt
          value={pendingTag.value}
          label={pendingTag.label}
          onDismiss={() => setPendingTag(null)}
          onConfirm={() => {
            if (onUpdateSetting) onUpdateSetting(pendingTag.settingsKey, [...(settings[pendingTag.settingsKey] || []), pendingTag.value.trim()]);
            setPendingTag(null);
          }}
        />
      )}
    </div>
  )
}

function SettingsRow({ label, sub, children }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 2px", borderBottom: "1px solid #1a1a24", gap: 12 }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, color: "#e2e0ff", fontFamily: "'DM Sans', sans-serif", fontWeight: 600 }}>{label}</div>
        {sub && <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", marginTop: 2 }}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}

function SettingsStepper({ value, onChange, min = 3, max = 20 }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0, background: "#19182a", border: "1px solid #343052", borderRadius: 12, overflow: "hidden", flexShrink: 0 }}>
      <button onClick={() => onChange(Math.max(min, value - 1))} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 16, cursor: "pointer", padding: "6px 12px", lineHeight: 1 }}>−</button>
      <span style={{ fontSize: 13, color: "#e2e0ff", fontFamily: "'DM Mono', monospace", minWidth: 24, textAlign: "center" }}>{value}</span>
      <button onClick={() => onChange(Math.min(max, value + 1))} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 16, cursor: "pointer", padding: "6px 12px", lineHeight: 1 }}>+</button>
    </div>
  );
}

function SettingsOptionPills({ value, options, onChange }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, justifyContent: "flex-end" }}>
      {options.map(o => (
        <button key={o.id} onClick={() => onChange(o.id)} style={{
          padding: "5px 11px", borderRadius: 99, fontSize: 11, cursor: "pointer",
          background: value === o.id ? "#a78bfa" : "#13131f",
          color: value === o.id ? "#0c0c14" : "#6b6a8f",
          border: `1px solid ${value === o.id ? "#a78bfa" : "#1f1f35"}`,
          fontWeight: value === o.id ? 700 : 400, fontFamily: "'DM Mono', monospace"
        }}>{o.label}</button>
      ))}
    </div>
  );
}

// Full-width choice block: bold label + sub caption, then pills that fill the
// row and wrap — matches the "Property Type" pattern from the reference
// (as opposed to SettingsRow+SettingsOptionPills, which crams small pills
// right-aligned next to a label — fine for a quick binary choice, wrong for
// a primary preference with several options).
function PreferenceBlock({ label, sub, value, options, onChange, isLast = false, compact = false }) {
  return (
    <div style={{ padding: "12px 2px", borderBottom: isLast ? "none" : "1px solid #1a1a24" }}>
      <div style={{ fontSize: 13, color: "#e2e0ff", fontFamily: "'DM Sans', sans-serif", fontWeight: 700, marginBottom: sub ? 2 : 8 }}>{label}</div>
      {sub && <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", marginBottom: 8 }}>{sub}</div>}
      <div style={{ display: "flex", flexWrap: compact ? "nowrap" : "wrap", gap: compact ? 4 : 5 }}>
        {options.map(o => (
          <button key={o.id} onClick={() => onChange(o.id)} style={{
            padding: compact ? "5px 4px" : "5px 11px", borderRadius: compact ? 8 : 99, fontSize: compact ? 10.5 : 11.5, cursor: "pointer",
            background: value === o.id ? "#a78bfa" : "transparent",
            color: value === o.id ? "#0c0c14" : "#c4c2f0",
            border: `1.5px solid ${value === o.id ? "#a78bfa" : "#2e2e48"}`,
            fontWeight: value === o.id ? 700 : 500, fontFamily: "'DM Sans', sans-serif",
            flex: compact ? "1 1 0" : "0 0 auto", minWidth: 0, textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}>
            {o.color && <span style={{ width: 10, height: 10, borderRadius: "50%", background: o.color, flexShrink: 0, border: value === o.id ? "1px solid #0c0c14" : "1px solid rgba(255,255,255,0.15)" }} />}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Real slider for wide-range numeric settings (native <input type=range> —
// cheap, accessible, accent-color themes it automatically). Reserved for
// ranges wide enough that a stepper would mean many taps; narrow ranges
// (e.g. 3–6) stay as SettingsStepper, where a slider would be fiddly.
function SettingsSliderRow({ label, sub, value, min, max, onChange, isLast = false }) {
  return (
    <div style={{ padding: "14px 2px", borderBottom: isLast ? "none" : "1px solid #1a1a24" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontSize: 14, color: "#e2e0ff", fontFamily: "'DM Sans', sans-serif", fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 13, color: "#a78bfa", fontWeight: 700, fontFamily: "'DM Mono', monospace" }}>{value}</span>
      </div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", marginTop: 2 }}>{sub}</div>}
      <input type="range" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: "#a78bfa", marginTop: 10, height: 4 }} />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{min}</span>
        <span style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{max}</span>
      </div>
    </div>
  );
}

// Minimal monoline section icons — same stroke language already used in the
// Help section (stroke="#a78bfa" strokeWidth=1.8, no fill). One per section
// header rather than one per row: a full per-row icon set (~25 distinct,
// recognizable glyphs) isn't realistic to hand-draw well without an icon
// library, and mediocre icons read worse than none. Section-level anchoring
// gets most of the visual benefit from the reference for a fraction of the cost.
const SETTINGS_ICONS = {
  star: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>,
  calendar: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>,
  palette: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.6-1-2.7 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15.5" cy="7.5" r="1"/></svg>,
  help: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>,
  online: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  eye: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>,
  card: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>,
  list: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>,
  chart: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/></svg>,
  sliders: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V14M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 12h6"/></svg>,
  layout: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>,
  person: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>,
  bell: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>,
  plug: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 2v6M15 2v6M6 8h12l-1 6a5 5 0 0 1-5 4 5 5 0 0 1-5-4L6 8z"/><path d="M12 18v4"/></svg>,
  data: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/></svg>,
  tag: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.6 12.6 12 21.2 2.8 12 2.8 2.8 12 2.8l8.6 8.6a2 2 0 0 1 0 2.9z"/><circle cx="7.3" cy="7.3" r="1"/></svg>,
};

// * One tab style for every detail page. The app had grown three — boxed segments on
// * a show, filled pills on an artist, and something else again on a friend — so the
// * same control looked different depending on which page you'd tapped through from.
// * `tabs` is [[id, label], …].
function DetailTabs({ tabs, active, onChange }) {
  return (
    <div style={{ display: "flex", padding: "0 16px", borderBottom: "1px solid #1f1f35" }}>
      {tabs.map(([id, label]) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          style={{
            flex: 1, background: "none", border: "none", cursor: "pointer",
            padding: "10px 0 9px", marginBottom: -1,
            borderBottom: `2px solid ${active === id ? "var(--accent)" : "transparent"}`,
            color: active === id ? "var(--accent)" : "#6b6a8f",
            fontWeight: active === id ? 700 : 400,
            fontSize: 11.5, fontFamily: "'DM Mono', monospace",
          }}
        >{label}</button>
      ))}
    </div>
  );
}

function SettingsSectionIcon({ id }) {
  const svg = SETTINGS_ICONS[id];
  if (!svg) return null;
  return <span style={{ width: 14, height: 14, display: "inline-flex", flexShrink: 0 }}>{svg}</span>;
}

function SettingsSection({ title, icon, children, collapsible = false, defaultOpen = true, subtitle = null, compact = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const isOpen = !collapsible || open;
  return (
    // * A collapsible section is the same object as a Collapsible, so it wears the
    // * same header — Settings had two accordion styles side by side otherwise.
    <div style={{ marginBottom: compact ? 12 : collapsible ? 8 : 22 }}>
      {collapsible ? (
        <button onClick={() => setOpen(o => !o)} style={{
          width: '100%', background: '#111119', border: 'none', borderRadius: 12, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 12px',
          marginBottom: isOpen ? 6 : 0,
        }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {icon && <SettingsSectionIcon id={icon} />}
            <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600, color: isOpen ? "#e2e0ff" : "#c4c2f0" }}>{title}</span>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            {!isOpen && subtitle && <span style={{ fontSize: 10, color: subtitle.color || '#6b6a8f', fontFamily: "'DM Mono', monospace" }}>{subtitle.label}</span>}
            <span style={{ fontSize: 12, color: 'var(--text-muted)', transform: isOpen ? 'rotate(180deg)' : 'none', display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
          </span>
        </button>
      ) : (
        // * A fixed section reads as a heading, not a control: brighter, no chevron,
        // * no hover affordance. Previously both kinds looked identical and the only
        // * clue was a small chevron you had to notice.
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#c4c2f0", fontFamily: "'Syne', sans-serif", fontWeight: 800, letterSpacing: "0.02em", margin: compact ? "0 0 5px 4px" : "0 0 8px 4px" }}>
          {icon && <SettingsSectionIcon id={icon} />}
          {title}
        </div>
      )}
      {isOpen && <div style={{ background: "#111119", borderRadius: 14, padding: "2px 12px", overflow: "hidden" }}>{children}</div>}
    </div>
  );
}

function SettingsToggle({ checked, onChange }) {
  return (
    <button
      onClick={() => { haptic(); onChange(!checked); }}
      style={{
        width: 38, height: 22, borderRadius: 99, border: "none", position: "relative",
        background: checked ? "var(--accent)" : "#2a2940", padding: 0, cursor: "pointer", flexShrink: 0,
        transition: "background 0.2s ease",
      }}
    >
      <span style={{
        width: 18, height: 18, borderRadius: 99, background: "#fff", display: "block", boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
        position: "absolute", top: 2, left: 2,
        transform: checked ? "translateX(16px)" : "translateX(0)",
        transition: "transform 0.28s cubic-bezier(.34,1.56,.64,1)",
      }} />
    </button>
  );
}

function SettingsActionRow({ icon, title, sub, tone = "accent", children }) {
  const palette = tone === "danger"
    ? { color: "#fb7185", bg: "rgba(251,113,133,0.1)", border: "rgba(251,113,133,0.32)" }
    : tone === "success"
      ? { color: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.32)" }
      : { color: "#a78bfa", bg: "rgba(167,139,250,0.12)", border: "rgba(167,139,250,0.32)" };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: "1px solid #232239" }}>
      <div style={{ width: 32, height: 32, borderRadius: 8, background: palette.bg, border: `1px solid ${palette.border}`, color: palette.color, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Mono', monospace", fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, color: tone === "danger" ? "#fb7185" : "#e2e0ff", fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}>{title}</div>
        {sub && <div style={{ fontSize: 11, color: "#7d7aa5", fontFamily: "'DM Sans', sans-serif", marginTop: 2 }}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}

const tagStyle = { display: "flex", alignItems: "center", gap: 4, background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 99, padding: "4px 10px", fontSize: 12, color: "#c4c2f0", fontFamily: "'DM Sans', sans-serif" };
const tagInput = { flex: 1, background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 8, color: "#c4c2f0", padding: "8px 12px", fontFamily: "'DM Sans', sans-serif", fontSize: 13 };
const addBtn = { background: "#1a1a30", border: "1px solid #a78bfa", borderRadius: 8, color: "#a78bfa", padding: "8px 14px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 600 };

// * Where each tag list actually lives on a concert. The Tags page only ever knew
// * the configured list; to say anything about use it has to read the shows too.
// * `read` returns every value a show carries for that kind; `write` puts a rewritten
// * set back, which is what rename and merge need.
const TAG_FIELDS = {
  genres: {
    read: c => getGenres(c),
    write: (c, vals) => ({ ...c, genre: vals.length === 0 ? null : vals.length === 1 ? vals[0] : vals }),
  },
  subgenres: {
    read: c => (c.subgenre ? [c.subgenre] : []),
    write: (c, vals) => ({ ...c, subgenre: vals[0] || null }),
  },
  languages: {
    read: c => (Array.isArray(c.language) ? c.language : c.language ? [c.language] : []),
    write: (c, vals) => ({ ...c, language: vals }),
  },
  venueSizes: {
    read: c => (c.venueSize ? [c.venueSize] : []),
    write: (c, vals) => ({ ...c, venueSize: vals[0] || null }),
  },
  merch: {
    read: c => (c.merch || []).map(m => m.item).filter(Boolean),
    write: (c, vals, from, to) => ({ ...c, merch: (c.merch || []).map(m => (m.item === from ? { ...m, item: to } : m)) }),
  },
  otherCosts: {
    read: c => (c.otherCosts || []).map(x => x.name).filter(Boolean),
    write: (c, vals, from, to) => ({ ...c, otherCosts: (c.otherCosts || []).map(x => (x.name === from ? { ...x, name: to } : x)) }),
  },
  ticketTypes: {
    read: c => (c.ticketType ? [c.ticketType] : []),
    write: (c, vals) => ({ ...c, ticketType: vals[0] || null }),
  },
  ticketAddons: {
    read: c => (Array.isArray(c.ticketAddons) ? c.ticketAddons : []),
    write: (c, vals) => ({ ...c, ticketAddons: vals }),
  },
};

// * Case- and punctuation-insensitive key, so "k-pop", "K-Pop" and "kpop" collapse
// * to one bucket for duplicate detection.
const tagKey = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const TagManager = ({ items, onRemove, input, onInput, onAdd, placeholder }) => (
    <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, padding: "14px", marginBottom: 4 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: items.length ? 10 : 0 }}>
        {items.map(item => (
          <div key={item} style={tagStyle}>{item}
            <button onClick={() => onRemove(item)} style={{ background: "none", border: "none", color: 'var(--text-muted)', cursor: "pointer", fontSize: 13, padding: 0, lineHeight: 1, marginLeft: 2 }}>×</button>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input aria-label={placeholder} value={input} onChange={e => onInput(e.target.value)} onKeyDown={e => e.key === "Enter" && onAdd()} placeholder={placeholder} style={tagInput} />
        <button onClick={onAdd} style={addBtn}>Add</button>
      </div>
    </div>
  );


// The Settings tab. Beyond preferences it also hosts the app's admin surface:
// tag lists (genres, merch categories, venue sizes…), saved venues and friend
// groups, Spotify connection, XLSX import/export, and
// sign-out.
// * Two save paths, deliberately: `onUpdate(key, value)` for a single preference,
// * `onUpdateAll(next)` for anything that has to change several keys atomically
// * (import, Spotify token exchange, bulk tag edits).
// ! onUpdateAll replaces the whole settings object. Callers must spread the current
// ! settings into `next` or they will wipe every unrelated preference.
// * The XLSX library is imported lazily via loadXlsx() — it is large and most
// * sessions never open import/export.
function SettingsView({ settings, onUpdate, onUpdateAll, concerts = [], onSaveConcert, onSaveConcertQuiet = () => {}, onDeleteConcert, onSignOut, userEmail, librarySync, onNotify = () => {}, onThemePreview = () => {}, badges = null, onOpenBadges = () => {}, onOpenReview = () => {} }) {
  // * While Settings is open its own update line is enough, so the floating update bar steps aside.
  useEffect(() => {
    document.body.dataset.settingsOpen = '1';
    return () => { delete document.body.dataset.settingsOpen; };
  }, []);
  const [exportData, setExportData] = useState(null);
  const [exportStatus, setExportStatus] = useState(null);
  const [importText, setImportText] = useState("");
  const [importStatus, setImportStatus] = useState(null);
  const [importMessage, setImportMessage] = useState("");
  const [importReport, setImportReport] = useState(null);
  const [newCategory, setNewCategory] = useState("");
  const [newGenre, setNewGenre] = useState("");
  const [newSubgenre, setNewSubgenre] = useState("");
  const [newLanguage, setNewLanguage] = useState("");
  const [newVenueSize, setNewVenueSize] = useState("");
  const [newTicketType, setNewTicketType] = useState("");
  const [newTicketAddon, setNewTicketAddon] = useState("");
  const [newOtherCost, setNewOtherCost] = useState("");
  const [newVenue, setNewVenue] = useState({ name: '', city: '', country: '', room: '' });
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupFriends, setNewGroupFriends] = useState([]);
  const handleRatingSystemChange = async (newScaleStr) => {
    const newScale = Number(newScaleStr);
    const oldScale = Number(local.ratingSystem || 5);
    if (newScale === oldScale) return;

    // Remember exactly what ratings looked like on the scale we're leaving,
    // so switching back later restores the originals instead of re-deriving
    // them (which would compound rounding loss on a 10→5→10 round trip).
    const snapshots = { ...(settings.ratingSnapshots || {}) };
    const leavingSnapshot = {};
    concerts.forEach(c => { if (c.rating) leavingSnapshot[c.id] = c.rating; });
    snapshots[String(oldScale)] = leavingSnapshot;

    const arrivingSnapshot = snapshots[String(newScale)] || {};
    const ratio = newScale / oldScale;
    const updates = [];
    concerts.forEach(c => {
      if (!c.rating) return;
      const remembered = arrivingSnapshot[c.id];
      const converted = remembered != null ? remembered : (ratio > 1 ? Math.round(c.rating * ratio) : Math.floor(c.rating * ratio));
      if (converted !== c.rating) updates.push({ ...c, rating: converted });
    });

    lUpdate("ratingSystem", newScale);
    onUpdate("ratingSystem", newScale);
    lUpdate("ratingSnapshots", snapshots);
    onUpdate("ratingSnapshots", snapshots);
    if (onSaveConcert) await Promise.all(updates.map(c => onSaveConcert(c)));
  };

  const [local, setLocal] = useState({ ...settings });
  const [saved, setSaved] = useState(false);
  const [openSection, setOpenSection] = useState(null);
  const [activeSettingsPage, setActiveSettingsPage] = useState(null);
  const settingsHeading = useRef(null);
  const previousSettingsPage = useRef(null);
  const { prefs: funPrefs } = useFunPrefs();
  const versionTap = useRef(createTapCounter(7, 1500)).current;
  // * Easter egg: seven quick taps on the version line unlock a secret colour.
  const onVersionTap = () => {
    if (!versionTap()) return;
    if (funPrefs.afterglow) { onNotify(EGG_LINES.afterglowAgain); return; }
    setFunPref('afterglow', true);
    fun.confetti({ count: 80 }); buzz('celebrate');
    onNotify(EGG_LINES.afterglow);
  };
  const sec = id => ({ open: openSection === id, onToggle: () => setOpenSection(s => s === id ? null : id) });
  // Collapsible draws only its own header row, so a section's body brings the card.
  const settingsCard = { background: "#111119", borderRadius: 12, padding: "2px 12px" };
  const [showSavedVenues, setShowSavedVenues] = useState(false);
  const [showFriendGroups, setShowFriendGroups] = useState(false);
  const [showAdvancedImport, setShowAdvancedImport] = useState(false);
  const [editingInitials, setEditingInitials] = useState(false);
  const [initialsInput, setInitialsInput] = useState('');

  // ! Settings is one JSON blob, and saving used to replace the whole thing with
  // ! `local` — a snapshot taken when the panel opened, which stopped resyncing the
  // ! moment you touched a control. Meanwhile artist Spotify lookups, venue geocoding
  // ! and rating changes write into that same blob in the background. Anything they
  // ! wrote after your first edit was silently reverted on Save, up to and including
  // ! the Spotify refresh token.
  //
  // * So track which keys you actually edited. Everything else follows `settings`
  // * live, and Save applies only your edits on top of the current values.
  const swUpdate = useSWUpdate();
  const appInstall = useAppInstall();

  const [tagDetail, setTagDetail] = useState(null);
  const [tagRename, setTagRename] = useState('');
  const [tagBusy, setTagBusy] = useState(false);

  // * The Tags page groups lists by meaning; these are the settings keys they map to.
  const settingsKeyFor = key => ({ merch: 'merchCategories', otherCosts: 'otherCostCategories' }[key] || key);

  // ! Renames and merges rewrite the value on every show that carries it, which is
  // ! what "rename" always implied and never did — deleting and re-adding left every
  // ! show on the old spelling. Writes go through the quiet save so a 40-show rename
  // ! doesn't fire 40 toasts.
  const mergeTags = async (list, from, to) => {
    const targets = from.filter(v => v && v !== to);
    if (targets.length === 0 || !to) return;
    setTagBusy(true);
    try {
      const field = TAG_FIELDS[list.key];
      const affected = concerts.filter(c => field.read(c).some(v => targets.includes(v)));
      for (const c of affected) {
        let next = c;
        for (const v of targets) {
          if (!field.read(next).includes(v)) continue;
          // * merch and otherCosts are lists of objects, so they rename in place;
          // * the rest are plain values and get a deduped set back.
          next = field.write(next, [...new Set(field.read(next).map(x => (x === v ? to : x)))], v, to);
        }
        const result = await onSaveConcertQuiet(next);
        if (result?.error) throw result.error;
      }
      // * Keep the configured list in step: drop the old spellings, make sure the
      // * surviving one is present.
      const settingsKey = settingsKeyFor(list.key);
      const nextList = [...new Set([...list.items.filter(v => !targets.includes(v)), to])];
      lUpdate(settingsKey, nextList);
      onUpdate(settingsKey, nextList);

      setTagDetail(null);
      setTagRename('');
      onNotify(affected.length === 0 ? 'Renamed' : `Updated ${affected.length} show${affected.length === 1 ? '' : 's'}`);
    } catch (err) {
      onNotify(err?.message || 'Could not finish — some shows may have changed', 'error');
    }
    setTagBusy(false);
  };

  const [exportScope, setExportScope] = useState('all');
  const [exportSnapshot, setExportSnapshot] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [importMode, setImportMode] = useState('replace');
  const [storageInfo, setStorageInfo] = useState(null);
  const [storageBusy, setStorageBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const photoCount = concerts.filter(c => c.photo).length;
  const dataBreakdown = [
    { k: 'shows', n: concerts.length, c: '#a78bfa' },
    { k: 'songs', n: concerts.reduce((s, c) => s + getSongList(c.setlist).length, 0), c: '#818cf8' },
    { k: photoCount === 1 ? 'photo' : 'photos', n: photoCount, c: '#f472b6' },
    { k: 'friends', n: new Set(concerts.flatMap(c => getFriends(c))).size, c: '#34d399' },
  ];

  // * Export scope. "Everything" is the default; the others exist so a slice can be
  // * shared without handing over the whole library.
  const exportRows = exportScope === 'year'
    ? concerts.filter(c => c.date?.slice(0, 4) === String(new Date().getFullYear()))
    : exportScope === 'photos'
      ? concerts.filter(c => c.photo)
      : concerts;

  // * How long since the last export, and how much has changed since. Goes amber at
  // * three months so the collapsed header is worth glancing at.
  const backupAge = (() => {
    const at = settings.lastExportAt ? new Date(settings.lastExportAt) : null;
    if (!at || Number.isNaN(at.getTime())) {
      return { color: '#f87171', title: 'Never exported', detail: `${concerts.length} shows have never been backed up`, subtitle: { label: 'never', color: '#f87171' } };
    }
    const days = Math.floor((Date.now() - at.getTime()) / 86400000);
    const since = concerts.length - (settings.lastExportCount || 0);
    const label = days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 31 ? `${days} days ago` : `${Math.round(days / 30)} months ago`;
    const stale = days >= 90;
    return {
      color: stale ? '#facc15' : '#34d399',
      title: `Last export ${label}`,
      detail: since > 0 ? `${since} show${since === 1 ? '' : 's'} added since then` : 'Nothing added since then',
      subtitle: { label, color: stale ? '#facc15' : '#6b6a8f' },
    };
  })();

  // * Called by every export path so the status above stays honest.
  const recordExport = (scope = exportScope, count = concerts.length) => {
    if (scope !== 'all') return;
    onUpdate('lastExportAt', new Date().toISOString());
    onUpdate('lastExportCount', count);
  };

  const loadStorageInfo = async () => {
    setStorageBusy(true);
    try {
      const files = await listUserPhotos();
      // * A file is in use if a show or an artist still points at it. These are the
      // * only two things that ever write a storage path (uploadConcertPhoto and
      // * uploadArtistPhoto), so this set is the complete picture.
      const used = new Set([
        ...concerts.map(c => c.photo).filter(Boolean),
        ...Object.values(settings.artistPhotos || {}).filter(Boolean),
      ]);
      const orphans = files.filter(f => !used.has(f.path));

      // ! Two refusals, because "everything looks unused" is far more likely to mean
      // ! we're looking at an incomplete library than that every file is junk.
      // ! useConcerts sets loaded=true on a DB error without populating anything, so
      // ! an empty `concerts` here can simply mean the fetch failed — and cleaning up
      // ! against it would delete every photo the account has.
      let unsafe = null;
      if (concerts.length === 0) {
        unsafe = "Can't check while no shows are loaded — reopen the app and try again.";
      } else if (files.length > 0 && orphans.length === files.length) {
        unsafe = "Every file looks unused, which usually means your library didn't load properly. Not offering to delete anything.";
      }

      setStorageInfo({
        files,
        used: files.reduce((s, f) => s + f.size, 0),
        orphans: unsafe ? [] : orphans,
        orphanBytes: unsafe ? 0 : orphans.reduce((s, f) => s + f.size, 0),
        unsafe,
      });
    } catch {
      onNotify('Could not read storage', 'error');
    }
    setStorageBusy(false);
  };

  const cleanUpOrphans = async () => {
    if (!storageInfo?.orphans.length) return;
    if (!window.confirm(`Permanently delete ${storageInfo.orphans.length} unused photo${storageInfo.orphans.length === 1 ? '' : 's'}? Shows still using a photo are not affected.`)) return;
    setStorageBusy(true);
    const { error } = await deletePhotos(storageInfo.orphans.map(f => f.path));
    setStorageBusy(false);
    if (error) { onNotify('Could not delete some files', 'error'); return; }
    onNotify(`Removed ${storageInfo.orphans.length} unused photo${storageInfo.orphans.length === 1 ? '' : 's'}`);
    loadStorageInfo();
  };

  // ! Irreversible. Photos go first (they can't be recovered from an export anyway),
  // ! then every show, then settings are reset to defaults.
  const handleDeleteEverything = async () => {
    if (deleteConfirm !== 'DELETE') return;
    if (librarySync && !librarySync.connected) { onNotify('Connect before deleting your library', 'error'); return; }
    setDeleteBusy(true);
    try {
      const files = await listUserPhotos();
      if (files.length > 0) {
        const { error } = await deletePhotos(files.map(f => f.path));
        if (error) throw error;
      }

      // ! Count failures rather than assuming. A half-finished delete that reports
      // ! success is worse than one that says so — you'd think you were done.
      let failed = 0;
      const pending = [];
      for (const c of concerts) {
        const result = await onDeleteConcert?.(c.id);
        if (result?.error) failed++;
        if (result?.synced) pending.push(result.synced);
      }
      const reset = await onUpdateAll?.({ ...DEFAULT_SETTINGS });
      if (reset?.error) throw reset.error;
      if (reset?.synced) pending.push(reset.synced);
      await clearOfflineTickets(userEmail || 'guest');
      const confirmed = (await Promise.all(pending)).every(Boolean);

      setDeleteConfirm('');
      if (failed > 0) {
        onNotify(`${failed} show${failed === 1 ? '' : 's'} could not be deleted — run it again`, 'error');
      } else if (confirmed) {
        clearCelebrated(globalThis.localStorage, userEmail || 'guest'); // a fresh log can celebrate its first show again
        clearSeen(globalThis.localStorage, userEmail || 'guest');
        clearTorn(globalThis.localStorage, userEmail || 'guest');
        onNotify('Everything deleted');
      } else {
        onNotify('Deleted here · cloud changes still syncing');
      }
    } catch (err) {
      onNotify(err?.message || 'Could not finish deleting — run it again', 'error');
    }
    setDeleteBusy(false);
  };

  // * "What's new" used to render the whole changelog every time, which is why it
  // * never felt like news. It now shows only the installed release; the version you
  // * last opened controls the unread indicator only.
  const [releases, setReleases] = useState(null);
  const [lastSeenVersion, setLastSeenVersion] = useState(() => {
    try { return localStorage.getItem(LAST_SEEN_VERSION_KEY) } catch { return null }
  });
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  useEffect(() => {
    fetch(`/changelog.md?v=${APP_VERSION}`, { cache: 'no-store' })
      .then(r => r.ok ? r.text() : '')
      .then(t => setReleases(parseChangelog(t).filter(release => release.version === APP_VERSION).slice(0, 1)))
      .catch(() => setReleases([]));
  }, []);
  // * Version is per-installed-build, so it belongs on the device rather than in the
  // * synced settings blob — reading release notes on your phone shouldn't mark them
  // * read on your laptop, which is running a different build.
  const markReleasesSeen = () => {
    try { localStorage.setItem(LAST_SEEN_VERSION_KEY, APP_VERSION) } catch { /* private mode */ }
    setLastSeenVersion(APP_VERSION);
  };
  const unseenReleases = (releases || []).filter(
    r => !lastSeenVersion || versionIsNewer(r.version, lastSeenVersion)
  );

  const settingsPages = [
    { id: 'logging', label: 'Shows & logging', description: 'Show day, setlists, ratings and categories', icon: 'list' },
    { id: 'appearance', label: 'Appearance & layout', description: 'Theme, opening view, cards and stats', icon: 'layout' },
    { id: 'connections', label: 'Connections', description: 'Spotify and concert search sources', icon: 'plug' },
    { id: 'offline', label: 'Offline & data', description: 'Sync, saved tickets, photos and backups', icon: 'data' },
    { id: 'account', label: 'Account', description: 'Profile and sign-in details', icon: 'person' },
  ];
  const enabledConcertSources = ['venues', 'ticketmaster', 'mojo'].filter(source => local.concertSearchSources?.[source] !== false).length;
  const closeSettingsPage = () => {
    setOpenSection(null);
    setActiveSettingsPage(null);
  };
  const closeWhatsNew = () => {
    markReleasesSeen();
    setWhatsNewOpen(false);
  };

  useBackButton(closeSettingsPage, activeSettingsPage !== null);
  useBackButton(() => {
    if (whatsNewOpen) closeWhatsNew();
    else if (editingInitials) setEditingInitials(false);
    else {
      setTagDetail(null);
      setTagRename('');
    }
  }, whatsNewOpen || editingInitials || tagDetail !== null);

  useEffect(() => {
    const previousPage = previousSettingsPage.current;
    if (!previousPage) return;
    document.getElementById('content-scroll')?.scrollTo({ top: 0, behavior: 'instant' });
    if (activeSettingsPage) settingsHeading.current?.focus({ preventScroll: true });
    else document.querySelector(`[data-settings-page="${previousPage}"]`)?.focus({ preventScroll: true });
  }, [activeSettingsPage]);

  const dirtyKeys = useRef(new Set());
  useEffect(() => {
    setLocal(prev => {
      const next = { ...settings };
      for (const k of dirtyKeys.current) next[k] = prev[k];
      return next;
    });
  }, [settings]);

  // * Picks up the Spotify Client ID written by the setup wizard (setup.html).
  // * The wizard stores it in localStorage as 'pending_spotify_client_id' so it
  // * survives the redirect back to the app, then this effect consumes it once.
  useEffect(() => {
    const pending = localStorage.getItem('pending_spotify_client_id');
    if (pending) {
      localStorage.removeItem('pending_spotify_client_id');
      if (!settings.spotifyClientId) lUpdate('spotifyClientId', pending);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // * Only your own edits count as unsaved changes. Comparing the whole blob meant a
  // * background write (an artist photo cached, a venue geocoded) lit up the Save
  // * button as though you had changed something.
  const changedKeys = [...dirtyKeys.current].filter(
    k => JSON.stringify(local[k]) !== JSON.stringify(settings[k])
  );
  const hasChanges = changedKeys.length > 0;
  const dirtyCount = changedKeys.length;
  const lUpdate = (key, value) => {
    dirtyKeys.current.add(key);
    setLocal(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  };
  const defaultViewOptions = [{ id: "stats", label: "Stats" }, { id: "home", label: "Shows" }, { id: "artists", label: "Artists" }, { id: "songs", label: "Songs" }, { id: "venues", label: "Venues" }];
  const defaultSortOptions = [{ id: "newest", label: "Date" }, { id: "oldest", label: "Oldest" }, { id: "alpha", label: "A-Z" }, { id: "price", label: "Price" }, { id: "rating", label: "Rating" }];
  // Monochrome icons in the app's accent color, so they hue-shift automatically
  // with the color theme (unlike <img> favicons, which are colour-compensated
  // to render true-to-life and so ignore theme changes).
  const socialLinks = [
    {
      href: "https://github.com/HoltropAF/concert_tracker",
      label: "GitHub",
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="#a78bfa"><path d="M12 2a10 10 0 0 0-3.162 19.49c.5.092.68-.216.68-.48 0-.236-.008-.86-.014-1.69-2.77.602-3.356-1.335-3.356-1.335-.454-1.154-1.108-1.462-1.108-1.462-.906-.62.068-.608.068-.608 1 .07 1.526 1.027 1.526 1.027.89 1.526 2.336 1.085 2.904.83.09-.644.35-1.085.636-1.334-2.212-.252-4.54-1.106-4.54-4.924 0-1.088.39-1.978 1.028-2.675-.104-.252-.446-1.268.098-2.644 0 0 .838-.268 2.746 1.022A9.55 9.55 0 0 1 12 6.84c.85.004 1.706.114 2.504.336 1.906-1.29 2.742-1.022 2.742-1.022.546 1.376.204 2.392.1 2.644.64.697 1.026 1.587 1.026 2.675 0 3.828-2.332 4.668-4.552 4.916.358.308.678.916.678 1.846 0 1.334-.012 2.41-.012 2.738 0 .266.18.576.688.478A10 10 0 0 0 12 2Z"/></svg>
    },
    {
      href: "https://www.threads.com/@annuhfloor",
      label: "Threads",
      icon: <svg width="18" height="18" viewBox="0 0 16 16" fill="#a78bfa"><path d="M6.321 6.016c-.27-.18-1.166-.802-1.166-.802.756-1.081 1.753-1.502 3.132-1.502.975 0 1.803.327 2.394.948s.928 1.509 1.005 2.644q.492.207.905.484c1.109.745 1.719 1.86 1.719 3.137 0 2.716-2.226 5.075-6.256 5.075C4.594 16 1 13.987 1 7.994 1 2.034 4.482 0 8.044 0 9.69 0 13.55.243 15 5.036l-1.36.353C12.516 1.974 10.163 1.43 8.006 1.43c-3.565 0-5.582 2.171-5.582 6.79 0 4.143 2.254 6.343 5.63 6.343 2.777 0 4.847-1.443 4.847-3.556 0-1.438-1.208-2.127-1.27-2.127-.236 1.234-.868 3.31-3.644 3.31-1.618 0-3.013-1.118-3.013-2.582 0-2.09 1.984-2.847 3.55-2.847.586 0 1.294.04 1.663.114 0-.637-.54-1.728-1.9-1.728-1.25 0-1.566.405-1.967.868ZM8.716 8.19c-2.04 0-2.304.87-2.304 1.416 0 .878 1.043 1.168 1.6 1.168 1.02 0 2.067-.282 2.232-2.423a6.2 6.2 0 0 0-1.528-.161"/></svg>
    },
    {
      href: "https://www.tiktok.com/@annuhfloor98",
      label: "TikTok",
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="#a78bfa"><path d="M15.86 3c.2 1.695 1.154 3.466 3.14 4.434v2.305a8.11 8.11 0 0 1-3.14-.797v6.493A5.451 5.451 0 1 1 10.41 10c.234 0 .462.014.69.044v2.355a3.11 3.11 0 1 0 2.42 3.036V3h2.34Z"/></svg>
    },
    {
      href: "https://open.spotify.com/user/lxvqdy1rt317aiskee5fh6bpm",
      label: "Spotify",
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="#a78bfa"><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424a.623.623 0 0 1-.857.207c-2.348-1.435-5.304-1.76-8.785-.964a.623.623 0 0 1-.277-1.215c3.809-.87 7.076-.496 9.712 1.115a.623.623 0 0 1 .207.857zm1.223-2.722a.78.78 0 0 1-1.072.257c-2.687-1.652-6.785-2.131-9.965-1.166a.78.78 0 0 1-.966-.519.781.781 0 0 1 .52-.966c3.632-1.102 8.147-.568 11.226 1.322a.78.78 0 0 1 .257 1.072zm.105-2.835C14.692 8.95 9.375 8.775 6.297 9.71a.937.937 0 1 1-.543-1.793c3.539-1.073 9.425-.866 13.146 1.385a.937.937 0 0 1-.986 1.565z"/></svg>
    },
    {
      href: "https://www.vinted.nl/member/50873825",
      label: "Vinted",
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1.5" fill="#a78bfa" stroke="none"/></svg>
    },
  ];
  const cycleOption = (options, current) => {
    const idx = Math.max(0, options.findIndex(o => o.id === current));
    return options[(idx + 1) % options.length].id;
  };
  const optionLabel = (options, current) => options.find(o => o.id === current)?.label || options[0]?.label || "";
  // * Appearance previews live, everything else waits for Save. Picking an accent
  // * colour that doesn't change anything until you commit is a bad way to pick a
  // * colour, so these three report their draft value up to the shell.
  useEffect(() => {
    onThemePreview({
      accentColor: local.accentColor,
      lightMode: local.lightMode,
      colorTheme: local.colorTheme,
    });
  }, [local.accentColor, local.lightMode, local.colorTheme]); // eslint-disable-line react-hooks/exhaustive-deps
  // * Separate effect with an empty dep array: the preview must be dropped when you
  // * leave Settings, but not re-created between individual colour changes.
  useEffect(() => () => onThemePreview(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  // * Throw away every pending edit and snap back to what's stored. Same effect as
  // * navigating away, but explicit — and it doesn't cost you your place on the page.
  const handleSettingsDiscard = () => {
    dirtyKeys.current = new Set();
    setLocal({ ...settings });
    setSaved(false);
  };

  const handleSettingsSave = async () => {
    const edited = [...dirtyKeys.current];
    if (edited.length === 0) return;
    // ! Build from `settings`, not from `local` — `settings` is the freshest copy and
    // ! carries anything written in the background while this panel was open. Only the
    // ! keys you actually edited are taken from `local`. Nothing else is touched, so
    // ! no existing preference can be dropped by saving.
    const next = { ...settings };
    for (const k of edited) next[k] = local[k];

    const result = onUpdateAll
      ? await onUpdateAll(next, {notify:true})
      : await edited.reduce(
          (chain, k) => chain.then(() => onUpdate(k, local[k])),
          Promise.resolve()
        );
    if (result?.error) {
      onNotify('Could not save settings', 'error');
      return;
    }
    dirtyKeys.current = new Set();
    setSaved(true);
    onNotify('Settings saved');
    setTimeout(() => setSaved(false), 3000);
  };

  const categories = local.merchCategories || [];
  const genres = local.genres || [];
  const subgenres = local.subgenres || [];
  const languages = local.languages || [];
  const venueSizes = local.venueSizes || [];

  const addCategory = () => {
    const t = newCategory.trim();
    if (!t || categories.map(c=>c.toLowerCase()).includes(t.toLowerCase())) return;
    lUpdate("merchCategories", [...categories, t]); setNewCategory("");
  };
  const removeCategory = (cat) => lUpdate("merchCategories", categories.filter(c => c !== cat));

  const addGenre = () => {
    const t = newGenre.trim();
    if (!t || genres.map(g=>g.toLowerCase()).includes(t.toLowerCase())) return;
    lUpdate("genres", [...genres, t]); setNewGenre("");
  };
  const removeGenre = (g) => lUpdate("genres", genres.filter(x => x !== g));

  const addSubgenre = () => {
    const t = newSubgenre.trim();
    if (!t || subgenres.map(g=>g.toLowerCase()).includes(t.toLowerCase())) return;
    lUpdate("subgenres", [...subgenres, t]); setNewSubgenre("");
  };
  const removeSubgenre = (g) => lUpdate("subgenres", subgenres.filter(x => x !== g));

  const addLanguage = () => {
    const t = newLanguage.trim();
    if (!t || languages.map(l=>l.toLowerCase()).includes(t.toLowerCase())) return;
    lUpdate("languages", [...languages, t]); setNewLanguage("");
  };
  const removeLanguage = (l) => lUpdate("languages", languages.filter(x => x !== l));

  const addVenueSize = () => {
    const t = newVenueSize.trim();
    if (!t || venueSizes.map(v=>v.toLowerCase()).includes(t.toLowerCase())) return;
    lUpdate("venueSizes", [...venueSizes, t]); setNewVenueSize("");
  };
  const removeVenueSize = (v) => lUpdate("venueSizes", venueSizes.filter(x => x !== v));
  const ticketTypes = local.ticketTypes || ['GA','GC','Seated'];
  const ticketAddons = local.ticketAddons || ['Barricade','VIP','Soundcheck','Hi-touch','Send-off','Early entry'];
  const addTicketType = () => { const t = newTicketType.trim(); if (!t || ticketTypes.includes(t)) return; lUpdate("ticketTypes", [...ticketTypes, t]); setNewTicketType(""); };
  const removeTicketType = (t) => lUpdate("ticketTypes", ticketTypes.filter(x => x !== t));
  const addTicketAddon = () => { const t = newTicketAddon.trim(); if (!t || ticketAddons.includes(t)) return; lUpdate("ticketAddons", [...ticketAddons, t]); setNewTicketAddon(""); };
  const removeTicketAddon = (t) => lUpdate("ticketAddons", ticketAddons.filter(x => x !== t));
  const otherCostCategories = local.otherCostCategories || ["Transport", "Food & drinks", "Hotel", "Parking", "Merch (other)", "Other"];
  const addOtherCostCategory = () => { const t = newOtherCost.trim(); if (!t || otherCostCategories.map(c=>c.toLowerCase()).includes(t.toLowerCase())) return; lUpdate("otherCostCategories", [...otherCostCategories, t]); setNewOtherCost(""); };
  const removeOtherCostCategory = (t) => lUpdate("otherCostCategories", otherCostCategories.filter(x => x !== t));

  const savedVenues = local.savedVenues || [];
  const addSavedVenue = () => {
    const v = { name: newVenue.name.trim(), city: newVenue.city.trim(), country: newVenue.country.trim(), room: newVenue.room.trim() };
    if (!v.name || !v.city || !v.country) return;
    if (savedVenues.some(x => x.name.toLowerCase() === v.name.toLowerCase() && x.city.toLowerCase() === v.city.toLowerCase())) return;
    const nextV = [...savedVenues, v];
    lUpdate("savedVenues", nextV);
    setNewVenue({ name: '', city: '', country: '', room: '' });
  };
  const removeSavedVenue = (i) => { const nextV = savedVenues.filter((_, j) => j !== i); lUpdate("savedVenues", nextV); };
  const importVenuesFromHistory = () => {
    const known = new Set(savedVenues.map(v => v.name.toLowerCase()));
    const found = {};
    [...concerts].sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(c => {
      if (c.venue && !known.has(c.venue.toLowerCase())) found[c.venue] = { name: c.venue, city: c.city || '', country: c.country || '', room: '' };
    });
    const adds = Object.values(found);
    if (adds.length === 0) { onNotify('All venues from your shows are already saved'); return; }
    const nextV = [...savedVenues, ...adds];
    lUpdate("savedVenues", nextV);
    onNotify(`Added ${adds.length} venue${adds.length === 1 ? '' : 's'} from your history`);
  };

  const friendGroups = local.friendGroups || [];
  const allFriendsFromConcerts = [...new Set(concerts.flatMap(c => getFriends(c)))].sort();
  const addFriendGroup = () => {
    const name = newGroupName.trim();
    if (!name || newGroupFriends.length === 0) return;
    if (friendGroups.some(g => g.name.toLowerCase() === name.toLowerCase())) return;
    const next = [...friendGroups, { name, friends: newGroupFriends }];
    lUpdate("friendGroups", next);
    setNewGroupName(''); setNewGroupFriends([]);
  };
  const removeFriendGroup = (i) => { const next = friendGroups.filter((_, j) => j !== i); lUpdate("friendGroups", next); };
  const importFriendGroupsFromHistory = () => {
    const existing = new Set(friendGroups.map(g => [...g.friends].sort().join('|')));
    const pairCount = {};
    concerts.forEach(c => {
      const fs = getFriends(c); if (fs.length < 2) return;
      const key = [...fs].sort().join('|');
      pairCount[key] = (pairCount[key] || 0) + 1;
    });
    const queue = Object.entries(pairCount)
      .filter(([key, count]) => count >= 3 && !existing.has(key))
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({ friends: key.split('|'), count, suggested: key.split('|').join(' & ') }));
    if (queue.length === 0) { onNotify('No new groups found (need 3+ shows together)'); return; }
    // ! This used to call setImportQueue/setImportNameInput, neither of which was ever
    // ! declared — the button threw a ReferenceError and crashed into the error
    // ! boundary. Adds every suggestion straight away instead of stepping through a
    // ! naming queue; you can rename or remove them from the list below.
    const next = [...friendGroups, ...queue.map(q => ({ name: q.suggested, friends: q.friends }))];
    lUpdate("friendGroups", next);
    onNotify(`Added ${queue.length} group${queue.length === 1 ? '' : 's'}`);
  };
  const toggleGroupFriend = (f) => setNewGroupFriends(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);

  const handleCsvExport = () => {
    const headers = ['ID','Date','Artist','Venue','Room','City','Country','Type','Tour','Genre','SubGenre','Language','Rating','TicketPrice','TicketItems','Merch','Favorite','Tags','CriedSong','Friends','Solo','VenueSize','Notes'];
    const rows = exportRows.map(c => [
      c.id, c.date, c.artist, c.venue, c.room||'', c.city, c.country, c.type, c.tour||'',
      c.genre||'', c.subgenre||'', (Array.isArray(c.language) ? c.language.join('; ') : c.language||''), c.rating||'', ticketTotal(c)||'',
      (c.tickets||[]).map(t => `${t.name||'Ticket'}:${t.price||0}`).join('; '),
      (c.merch||[]).map(m => `${m.item||'Item'}:${m.price||0}`).join('; '),
      c.favorite ? 'yes' : '', (c.tags||[]).join('; '), c.criedSong || '',
      getFriends(c).join('; '), c.solo?'yes':'', c.venueSize||'', (c.notes||'').replace(/\n/g,' ')
    ].map(v => `"${String(v).replace(/"/g,'""')}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='settracker.csv'; a.click();
    URL.revokeObjectURL(url);
    recordExport();
  };

  const handleXlsxExport = async () => {
    const XLSX = await loadXlsx();
    const wb = XLSX.utils.book_new();

    // Sheet 1: Shows
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportRows.map(c => ({
      ID: c.id, Date: c.date, Artist: c.artist, Venue: c.venue, Room: c.room || '',
      City: c.city, Country: c.country, Type: c.type, Tour: c.tour || '',
      SeenAs: c.seenAs || '', Genre: c.genre || '', Subgenre: c.subgenre || '',
      Language: (Array.isArray(c.language) ? c.language : [c.language || '']).join('; '),
      Rating: c.rating || '', TicketPrice: ticketTotal(c) || '',
      TicketItems: (c.tickets||[]).map(t => `${t.name||'Ticket'}:${t.price||0}`).join('; '),
      Merch: (c.merch||[]).map(m => `${m.item||'Item'}:${m.price||0}`).join('; '),
      Favorite: c.favorite ? 'yes' : '', Tags: (c.tags||[]).join('; '), CriedSong: c.criedSong || '',
      Friends: getFriends(c).join('; '), Solo: c.solo ? 'yes' : '',
      VenueSize: c.venueSize || '', Notes: c.notes || '',
      Wishlist: c.wishlist ? 'yes' : '', EndDate: c.endDate || '',
      AttendanceMode: c.attendanceMode || 'in_person', OnlineType: c.onlineType || '', Platform: c.platform || '',
      TicketType: c.ticketType || '', TicketAddons: JSON.stringify(c.ticketAddons || []),
      OtherCosts: JSON.stringify(c.otherCosts || []), Acts: JSON.stringify(c.acts || []),
    }))), 'Shows');

    // Preserve fields without spreadsheet columns, including photo references.
    const extraRows = [];
    exportRows.forEach(c => {
      const json = JSON.stringify(c);
      for (let offset = 0; offset < json.length; offset += 30000) extraRows.push({ ConcertID: c.id, Part: offset / 30000, JSON: json.slice(offset, offset + 30000) });
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(extraRows), 'Record details');

    // Sheet 2: Setlists (main artist + support acts, each song its own row)
    const setlistRows = [];
    exportRows.forEach(c => {
      normalizeSetlistRows(c.setlist).forEach((s, i) => setlistRows.push({
        ConcertID: c.id, Date: c.date, MainArtist: c.artist,
        Performer: c.artist, IsSupport: 'no',
        Position: i + 1, Song: getSongName(s), Note: getSongInfo(s) || '',
        RowType: isSectionRow(s) ? 'section' : 'song', SectionLabel: isSectionRow(s) ? s.label : '', Metadata: JSON.stringify(typeof s === 'object' ? s : {}),
      }));
      Object.entries(c.supportSetlists || {}).forEach(([artist, songs]) =>
        normalizeSetlistRows(songs).forEach((s, i) => setlistRows.push({
          ConcertID: c.id, Date: c.date, MainArtist: c.artist,
          Performer: artist, IsSupport: 'yes',
          Position: i + 1, Song: getSongName(s), Note: getSongInfo(s) || '',
          RowType: isSectionRow(s) ? 'section' : 'song', SectionLabel: isSectionRow(s) ? s.label : '', Metadata: JSON.stringify(typeof s === 'object' ? s : {}),
        }))
      );
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(setlistRows.length ? setlistRows : [{}]), 'Setlists');

    // Sheet 3: Support acts
    const supportRows = [];
    exportRows.forEach(c => (c.support || []).forEach(s => supportRows.push({
      ConcertID: c.id, Date: c.date, MainArtist: c.artist,
      SupportAct: getSupportName(s), Role: getSupportRole(s),
    })));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(supportRows.length ? supportRows : [{}]), 'Support acts');

    XLSX.writeFile(wb, 'settracker.xlsx');
    recordExport();
  };

  const handleExport = async () => {
    try {
      setExportData(JSON.stringify(exportRows, null, 2));
      setExportSnapshot({ scope: exportScope, count: exportRows.length });
    } catch (e) {
      setExportStatus("error");
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportData);
      recordExport(exportSnapshot?.scope, exportSnapshot?.count);
      setExportStatus("copied");
      onNotify('Backup copied');
      setTimeout(() => setExportStatus(null), 2000);
    } catch (e) {
      setExportStatus("error");
      onNotify('Could not copy backup', 'error');
    }
  };

  const asArray = (value) => {
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === 'string') return value.split(';').map(s => s.trim()).filter(Boolean);
    return [];
  };

  const asNumber = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };

  const normalizeDate = (value) => {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
    const d = new Date(`${trimmed}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : trimmed;
  };

  const excelDateToIso = (value, XLSX) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      const d = XLSX.SSF.parse_date_code(value);
      if (!d) return null;
      return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    }
    return normalizeDate(String(value || ''));
  };

  const normalizeConcertForImport = (raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const artist = typeof raw.artist === 'string' ? raw.artist.trim() : '';
    const date = normalizeDate(raw.date);
    if (!artist || !date) return null;

    const ratingMax = settings.ratingSystem || 5;
    const rating = asNumber(raw.rating);
    const safeRating = rating && rating >= 1 && rating <= ratingMax ? rating : null;
    const rawType = typeof raw.type === 'string' ? raw.type.toLowerCase() : raw.type;
    const type = rawType === 'festival' ? 'festival' : 'concert';
    const id = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    return {
      ...raw,
      id,
      artist,
      date,
      endDate: type === 'festival' ? normalizeDate(raw.endDate) || '' : raw.endDate || '',
      venue: typeof raw.venue === 'string' ? raw.venue : '',
      room: typeof raw.room === 'string' ? raw.room : '',
      city: typeof raw.city === 'string' ? raw.city : '',
      country: typeof raw.country === 'string' ? raw.country : '',
      type,
      tour: typeof raw.tour === 'string' ? raw.tour : '',
      support: Array.isArray(raw.support) ? raw.support : [],
      friends: asArray(raw.friends),
      solo: raw.solo === true || raw.solo === 'yes',
      rating: safeRating,
      ticketPrice: asNumber(raw.ticketPrice),
      otherCost: asNumber(raw.otherCost),
      costBreakdown: raw.costBreakdown && typeof raw.costBreakdown === 'object' ? {
        travel: asNumber(raw.costBreakdown.travel), stay: asNumber(raw.costBreakdown.stay),
        food: asNumber(raw.costBreakdown.food), other: asNumber(raw.costBreakdown.other),
      } : null,
      merch: Array.isArray(raw.merch) ? raw.merch : [],
      notes: typeof raw.notes === 'string' ? raw.notes : '',
      genre: raw.genre || null,
      subgenre: raw.subgenre || null,
      language: asArray(raw.language),
      venueSize: raw.venueSize || null,
      seenAs: raw.seenAs || (type === 'festival' ? 'Festival' : 'Headliner'),
      acts: Array.isArray(raw.acts) ? raw.acts : [],
      setlist: Array.isArray(raw.setlist) ? raw.setlist : [],
      supportSetlists: raw.supportSetlists && typeof raw.supportSetlists === 'object' ? raw.supportSetlists : {},
    };
  };

  // * Import used to apply the moment you picked a file. Now every path stages here
  // * first so you can see what would change and back out — the one destructive
  // * action in this section that had no confirmation at all.
  const hasImportChanges = (existing, incoming) => JSON.stringify(normalizeConcertForImport(existing)) !== JSON.stringify(normalizeConcertForImport({ ...existing, ...incoming }));
  const stageImport = (rows) => {
    const valid = rows.map(normalizeConcertForImport).filter(Boolean);
    const skipped = rows.length - valid.length;
    if (valid.length === 0) {
      setImportStatus("error");
      setImportMessage("No valid concerts found — each row needs at least an Artist and Date.");
      return;
    }
    const byId = new Map(concerts.map(c => [c.id, c]));
    const isNew = c => !byId.has(c.id);
    const isChanged = c => byId.has(c.id) && hasImportChanges(byId.get(c.id), c);
    setImportStatus(null); setImportMessage(""); setImportReport(null);
    setPendingImport({
      rows: valid,
      total: rows.length,
      skipped,
      added: valid.filter(isNew).length,
      changed: valid.filter(isChanged).length,
      unchanged: valid.filter(c => !isNew(c) && !isChanged(c)).length,
    });
  };

  // * mode 'merge' keeps what you already have when a show exists on both sides;
  // * 'replace' lets the file win. Previously the file always won, silently.
  const doImport = async (rows, mode = 'replace') => {
    const valid = rows.map(normalizeConcertForImport).filter(Boolean);
    const skipped = rows.length - valid.length;
    if (valid.length === 0) { setImportStatus("error"); setImportMessage("No valid concerts found — each row needs at least an Artist and Date."); return; }
    const existingById = new Map(concerts.map(c => [c.id, c]));
    const toWrite = valid.filter(c => !existingById.has(c.id) || (mode !== 'merge' && hasImportChanges(existingById.get(c.id), c)));
    let failed = 0;
    let queued = 0;
    for (const c of toWrite) {
      const result = await onSaveConcert(c);
      if (result?.error) failed++;
      else if (result?.queued) queued++;
    }
    const imported = toWrite.length - failed;
    const keptMine = valid.length - toWrite.length;
    setImportReport({ total: rows.length, imported, skipped: skipped + keptMine, failed });
    const syncNote = queued ? ' Changes were saved to this device. Check sync status for your account.' : '';
    if (failed > 0) {
      setImportStatus("error");
      setImportMessage(`Imported ${imported}, skipped ${skipped + keptMine}, failed ${failed}.${syncNote}`);
      onNotify('Import finished with errors', 'error');
      return;
    }
    setImportStatus("success");
    setImportMessage(`Imported ${imported} concert${imported !== 1 ? 's' : ''}${skipped > 0 ? ` (${skipped} skipped)` : ''}.${syncNote}`);
    onNotify(queued ? 'Import saved to this device' : 'Import finished');
  };

  const handleImport = async () => {
    setImportReport(null);
    try {
      let parsed;
      try { parsed = JSON.parse(importText); } catch { setImportStatus("error"); setImportMessage("Couldn't read this as JSON — check for missing brackets or commas."); return; }
      if (!Array.isArray(parsed)) { setImportStatus("error"); setImportMessage("Expected a list of concerts (JSON array starting with [ ). Got a different format."); return; }
      if (parsed.length === 0) { setImportStatus("error"); setImportMessage("The JSON is empty — no concerts to import."); return; }
      setImportText("");
      stageImport(parsed);
    } catch { setImportStatus("error"); setImportMessage("The JSON was read, but its concerts couldn't be prepared for import. Check that each item has at least an artist and a date."); }
  };

  const parseCSV = (text) => {
    const parseRow = (line) => {
      const fields = []; let cur = ''; let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') { if (inQ && line[i+1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
        else if (ch === ',' && !inQ) { fields.push(cur); cur = ''; }
        else cur += ch;
      }
      fields.push(cur); return fields;
    };
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length < 2) return { error: "The CSV file looks empty — it needs a header row and at least one concert row." };
    const headers = parseRow(lines[0]);
    if (!headers.includes('Artist') || !headers.includes('Date')) {
      return { error: `CSV is missing required columns. Found: ${headers.join(', ')}. Expected at least: Artist, Date.` };
    }
    return lines.slice(1).map(line => {
      const vals = parseRow(line);
      const obj = {};
      headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
      return {
        id: obj.ID || `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date: obj.Date || null, artist: obj.Artist || null, venue: obj.Venue || '', room: obj.Room || null,
        city: obj.City || '', country: obj.Country || '', type: obj.Type || 'concert',
        tour: obj.Tour || null, genre: obj.Genre || null, subgenre: obj.SubGenre || null,
        language: obj.Language ? obj.Language.split('; ').filter(Boolean) : [],
        rating: obj.Rating ? parseInt(obj.Rating) : null,
        ticketPrice: obj.TicketPrice ? parseFloat(obj.TicketPrice) : null,
        tickets: obj.TicketItems ? obj.TicketItems.split('; ').filter(Boolean).map(s => { const idx = s.lastIndexOf(':'); return { name: idx > -1 ? s.slice(0, idx) : s, price: idx > -1 ? parseFloat(s.slice(idx + 1)) || 0 : 0 }; }) : [],
        merch: obj.Merch ? obj.Merch.split('; ').filter(Boolean).map(s => { const idx = s.lastIndexOf(':'); return { item: idx > -1 ? s.slice(0, idx) : s, price: idx > -1 ? parseFloat(s.slice(idx + 1)) || 0 : 0 }; }) : [],
        favorite: obj.Favorite === 'yes', tags: obj.Tags ? obj.Tags.split('; ').filter(Boolean) : [], criedSong: obj.CriedSong || null,
        friends: obj.Friends ? obj.Friends.split('; ').filter(Boolean) : [],
        solo: obj.Solo === 'yes', venueSize: obj.VenueSize || null, notes: obj.Notes || null,
        seenAs: obj.SeenAs || null, support: [],
      };
    });
  };

  const handleFileImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        if (file.name.endsWith('.csv')) {
          const result = parseCSV(ev.target.result);
          if (result?.error) { setImportStatus("error"); setImportMessage(result.error); return; }
          stageImport(result);
        } else {
          let parsed;
          try { parsed = JSON.parse(ev.target.result); } catch { setImportStatus("error"); setImportMessage("Couldn't read the file as JSON — it may be corrupted or the wrong format."); return; }
          if (!Array.isArray(parsed)) { setImportStatus("error"); setImportMessage("Expected a list of concerts (JSON array). Got a different format."); return; }
          stageImport(parsed);
        }
      } catch { setImportStatus("error"); setImportMessage("Couldn't read this file. Use an XLSX, CSV or JSON export, and check it isn't open or still downloading."); }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleXlsxImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const XLSX = await loadXlsx();
        const wb = XLSX.read(ev.target.result, { type: 'array' });

        // Merge support acts from "Support acts" sheet into existing concerts
        const supportSheet = wb.Sheets['Support acts'];
        if (supportSheet && !wb.Sheets['Shows']) {
          const rows = XLSX.utils.sheet_to_json(supportSheet);
          const byId = {};
          rows.forEach(r => {
            const id = r.ConcertID;
            const name = r.SupportAct;
            const role = r.Role || 'support';
            if (!id || !name) return;
            if (!byId[id]) byId[id] = [];
            byId[id].push({ name, role });
          });
          const updates = [];
          for (const concert of concerts) {
            const incoming = byId[concert.id];
            if (!incoming) continue;
            const existingNames = (concert.support || []).map(s => getSupportName(s).toLowerCase());
            const toAdd = incoming.filter(a => !existingNames.includes(a.name.toLowerCase()));
            if (toAdd.length === 0) continue;
            updates.push({ ...concert, support: [...(concert.support || []), ...toAdd] });
          }
          if (updates.length > 0) {
            stageImport(updates);
          } else {
            setImportStatus("success");
            setImportMessage("All support acts were already up to date — nothing to add.");
          }
          return;
        }

        // Fallback: try reading Shows sheet as full concert import
        const showsSheet = wb.Sheets['Shows'];
        if (!showsSheet) { setImportStatus("error"); setImportMessage("No recognised sheet found. Expected 'Support acts' or 'Shows'."); return; }
        const rows = XLSX.utils.sheet_to_json(showsSheet);
        const detailRows = wb.Sheets['Record details'] ? XLSX.utils.sheet_to_json(wb.Sheets['Record details']) : [];
        const details = new Map();
        for (const r of detailRows) {
          if (!details.has(String(r.ConcertID))) details.set(String(r.ConcertID), []);
          details.get(String(r.ConcertID)).push(r);
        }
        const metadata = id => details.has(String(id)) ? JSON.parse(details.get(String(id)).sort((a,b) => Number(a.Part) - Number(b.Part)).map(r => r.JSON).join('')) : {};
        const parsed = rows.map(r => ({
          ...metadata(r.ID),
          id: r.ID || `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          date: excelDateToIso(r.Date, XLSX), artist: r.Artist || null, venue: r.Venue || '', room: r.Room || null,
          city: r.City || '', country: r.Country || '', type: r.Type || 'concert',
          tour: r.Tour || null, genre: r.Genre || null, subgenre: r.Subgenre || null,
          language: r.Language ? r.Language.split('; ').filter(Boolean) : [],
          rating: r.Rating ? Number(r.Rating) : null,
          ticketPrice: r.TicketPrice ? parseFloat(r.TicketPrice) : null,
          tickets: r.TicketItems ? String(r.TicketItems).split('; ').filter(Boolean).map(s => { const idx = s.lastIndexOf(':'); return { name: idx > -1 ? s.slice(0, idx) : s, price: idx > -1 ? parseFloat(s.slice(idx + 1)) || 0 : 0 }; }) : [],
          merch: r.Merch ? String(r.Merch).split('; ').filter(Boolean).map(s => { const idx = s.lastIndexOf(':'); return { item: idx > -1 ? s.slice(0, idx) : s, price: idx > -1 ? parseFloat(s.slice(idx + 1)) || 0 : 0 }; }) : [],
          favorite: r.Favorite === 'yes', tags: r.Tags ? String(r.Tags).split('; ').filter(Boolean) : [], criedSong: r.CriedSong || null,
          friends: r.Friends ? r.Friends.split('; ').filter(Boolean) : [],
          solo: r.Solo === 'yes', venueSize: r.VenueSize || null, notes: r.Notes || null,
          seenAs: r.SeenAs || null, support: [],
          wishlist: r.Wishlist === 'yes', endDate: excelDateToIso(r.EndDate, XLSX) || '',
          attendanceMode: r.AttendanceMode || 'in_person', onlineType: r.OnlineType || '', platform: r.Platform || '',
          ticketType: r.TicketType || null, ticketAddons: r.TicketAddons ? JSON.parse(r.TicketAddons) : [],
          otherCosts: r.OtherCosts ? JSON.parse(r.OtherCosts) : [], acts: r.Acts ? JSON.parse(r.Acts) : [],
        }));
        const supportRows = supportSheet ? XLSX.utils.sheet_to_json(supportSheet) : [];
        const songRows = wb.Sheets['Setlists'] ? XLSX.utils.sheet_to_json(wb.Sheets['Setlists']) : [];
        parsed.forEach(concert => {
          concert.support = supportRows.filter(r => String(r.ConcertID) === String(concert.id) && r.SupportAct)
            .map(r => ({ name: r.SupportAct, role: r.Role || 'support' }));
          concert.setlist = [];
          concert.supportSetlists = Object.create(null);
          songRows.filter(r => String(r.ConcertID) === String(concert.id) && (r.Song || r.RowType === 'section'))
            .sort((a, b) => Number(a.Position) - Number(b.Position))
            .forEach(r => {
              const extra = r.Metadata ? JSON.parse(r.Metadata) : {};
              const song = r.RowType === 'section' ? { ...extra, type: 'section', label: r.SectionLabel || '' } : r.Note || Object.keys(extra).length ? { ...extra, name: r.Song, info: r.Note || '' } : r.Song;
              if (r.IsSupport === 'yes' && r.Performer) {
                (concert.supportSetlists[r.Performer] ||= []).push(song);
              } else concert.setlist.push(song);
            });
        });
        stageImport(parsed);
      } catch (err) {
        setImportStatus("error");
        setImportMessage(`Couldn't read this XLSX file${err?.message ? ` (${err.message})` : ''}. Check it's a settracker export or has the columns from the import template.`);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  return (
    <div style={{ padding: activeSettingsPage || hasChanges || saved ? "16px 10px 100px" : "12px 10px 20px", width: "min(100%, 430px)", margin: "0 auto" }}>
      {/* * Nothing on this page reaches the database until this is pressed, so it has
          * to be impossible to miss and easy to reach. It sits above the bottom nav
          * rather than in the top-right corner, which is the worst spot for a thumb,
          * and it names how many changes are pending so "unsaved" is never a guess.
          * Leaving the page unmounts this view and drops `local` — that is the
          * discard path, and it is deliberate. */}
      {(hasChanges || saved) && (
        <div style={{
          position: "fixed", left: "50%", transform: "translateX(-50%)",
          bottom: "calc(58px + env(safe-area-inset-bottom, 0px))",
          width: "calc(100% - 24px)", maxWidth: 430, zIndex: 300,
          display: "flex", alignItems: "center", gap: 10,
          background: "#13131f", border: `1px solid ${saved ? "#34d399" : "#a78bfa"}`,
          borderRadius: 12, padding: "10px 12px",
          boxShadow: "0 8px 28px rgba(0,0,0,0.6)", transition: "border-color 0.15s",
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, color: saved ? "#34d399" : "#e2e0ff", fontWeight: 600 }}>
              {saved ? "Saved" : `${dirtyCount} unsaved change${dirtyCount === 1 ? "" : "s"}`}
            </div>
            {!saved && (
              <div style={{ fontSize: 9.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 1 }}>
                Leaving Settings discards them
              </div>
            )}
          </div>
          {!saved && (
            <button onClick={handleSettingsDiscard} style={{
              background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)',
              fontSize: 11, padding: "7px 12px", cursor: "pointer", fontFamily: "'DM Mono', monospace", flexShrink: 0,
            }}>Discard</button>
          )}
          <button onClick={handleSettingsSave} disabled={saved} style={{
            background: saved ? "#34d399" : "#a78bfa", border: "none",
            color: "#0c0c14", borderRadius: 8, padding: "8px 18px",
            fontSize: 12.5, fontWeight: 700, cursor: saved ? "default" : "pointer",
            fontFamily: "'DM Sans', sans-serif", flexShrink: 0,
          }}>{saved ? "✓" : "Save"}</button>
        </div>
      )}

      {activeSettingsPage ? (
        <div style={{ marginBottom: 14 }}>
          <button type="button" onClick={closeSettingsPage} style={{ minHeight: 44, background: 'none', border: 0, padding: '0 8px', color: 'var(--accent)', fontSize: 13, cursor: 'pointer' }}>
            <span aria-hidden="true">←</span> Back to Settings
          </button>
          <h2 ref={settingsHeading} tabIndex={-1} style={{ margin: '0 2px 10px', color: '#e2e0ff', fontFamily: "'Syne', sans-serif", fontSize: 20 }}>
            {settingsPages.find(page => page.id === activeSettingsPage)?.label}
          </h2>

        </div>
      ) : (
        <>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 4, padding: "0 2px" }}>
        <span onClick={onVersionTap} style={{ fontSize: 10, color: unseenReleases.length > 0 ? "var(--accent)" : "#4a4870", fontFamily: "'DM Mono', monospace", flex: 1 }}>
          {swUpdate.pending ? `Version ${APP_VERSION} · a newer one is ready` : unseenReleases.length > 0 ? `Updated to v${APP_VERSION}` : `Installed · v${APP_VERSION}`}
        </span>
        <button type="button" disabled={swUpdate.pending ? !swUpdate.apply : swUpdate.checking || !swUpdate.check} onClick={() => swUpdate.pending ? swUpdate.apply?.() : swUpdate.check?.()} style={{ background: 'none', border: 0, color: '#a78bfa', padding: '8px 2px', minHeight: 44, fontSize: 11, fontFamily: "'DM Mono', monospace", cursor: 'pointer', flexShrink: 0, opacity: swUpdate.checking ? 0.5 : 1 }}>
          {swUpdate.pending ? 'Update now' : swUpdate.checking ? 'Checking…' : 'Check updates'}
        </button>
        {releases !== null && releases.length > 0 && (
          <button onClick={() => { setWhatsNewOpen(true); }} style={{
            background: unseenReleases.length > 0 ? "#30284d" : "none",
            border: `1px solid ${unseenReleases.length > 0 ? "#5e4c8f" : "transparent"}`,
            borderRadius: 99, color: unseenReleases.length > 0 ? "#a78bfa" : "#6b6a8f",
            fontSize: 10, cursor: "pointer", fontFamily: "'DM Mono', monospace",
            padding: unseenReleases.length > 0 ? "3px 10px" : "3px 2px",
          }}>
            What's new
          </button>
        )}
      </div>

      <div role="status" aria-live="polite" style={{ fontSize: 11, color: '#9491b8', margin: swUpdate.pending || swUpdate.checking || swUpdate.result || swUpdate.checkedAt ? '0 2px 12px' : 0, lineHeight: 1.5 }}>
        {swUpdate.pending ? 'Save any open edits first; updating reloads the app.' : swUpdate.checking ? 'Checking for updates…' : ({ current: 'You’re up to date.', offline: 'You’re offline. Try again when connected.', failed: 'Check failed. Please try again.', unsupported: 'Update checks aren’t available here yet.' }[swUpdate.result] || '')}
        {!swUpdate.pending && !swUpdate.checking && swUpdate.checkedAt && <span> · Checked {new Date(swUpdate.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
      </div>
        {badges && (
          <button type="button" onClick={onOpenBadges} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', boxSizing: 'border-box', minHeight: 44, margin: '0 0 12px', padding: '6px 12px', background: '#111119', border: 0, borderRadius: 12, color: '#c4c2f0', fontSize: 13, cursor: 'pointer' }}>
            <span><span aria-hidden="true">🏅 </span>Badges</span>
            <span style={{ fontSize: 11, color: '#9491b8', fontFamily: "'DM Mono', monospace" }}>{badges.earned} of {badges.total} ›</span>
          </button>
        )}
        <SettingsSearch onPick={({ page, section }) => {
          if (page === 'badges') { onOpenBadges(); return; }
          if (page === 'review') { onOpenReview(); return; }
          previousSettingsPage.current = page;
          setOpenSection(section || null);
          setActiveSettingsPage(page);
        }} />
        <SettingsSection title="Preferences" icon="sliders" compact>
          <nav aria-label="Preferences">
            {settingsPages.map(({ id, label, description, icon }, index) => (
              <button key={id} type="button" title={description} data-settings-page={id} onClick={() => {
                previousSettingsPage.current = id;
                setOpenSection(null);
                setActiveSettingsPage(id);
              }} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', minHeight: 40, boxSizing: 'border-box',
                padding: '5px 2px', background: 'none', border: 0, borderBottom: index < settingsPages.length - 1 ? '1px solid #1a1a24' : 'none',
                color: '#b6b3d7', fontSize: 13, fontFamily: "'DM Sans', sans-serif", fontWeight: 600, textAlign: 'left', cursor: 'pointer',
              }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(167,139,250,0.1)', flexShrink: 0 }}>
                    <SettingsSectionIcon id={icon} />
                  </span>
                  <span>{label}</span>
                </span>
                <span aria-hidden="true" style={{ color: 'var(--text-muted)', fontSize: 13, flexShrink: 0 }}>›</span>
              </button>
            ))}
          </nav>
        </SettingsSection>
        {appInstall.available && <button type="button" onClick={() => appInstall.prompt?.()} style={{ minHeight: 44, padding: '6px 2px', marginTop: 6, background: 'none', border: 0, color: 'var(--accent)', fontSize: 12, cursor: 'pointer' }}>Install settracker on your device</button>}

        <div>


            <SettingsSection title="Help" icon="help" compact>
              {[
                { svg: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>, label: "Report a bug or suggest a feature", url: "https://github.com/HoltropAF/concert_tracker/issues/new" },
                { svg: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>, label: "Releases and changelog", url: "https://github.com/HoltropAF/concert_tracker/releases" },
                { svg: <svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>, label: "Documentation", url: "https://github.com/HoltropAF/concert_tracker/wiki" },
              ].map(({ svg, label, url }, i, arr) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 40, boxSizing: "border-box", color: "#b6b3d7", fontSize: 13, fontFamily: "'DM Sans', sans-serif", fontWeight: 600, textDecoration: "none", padding: "5px 2px", borderBottom: i < arr.length - 1 ? "1px solid #1a1a24" : "none" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <span style={{ width: 22, height: 22, borderRadius: 6, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "rgba(167,139,250,0.1)", flexShrink: 0 }}>
                      <span style={{ width: 15, height: 15, display: "flex" }}>{svg}</span>
                    </span>
                    <span>{label}</span>
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13, flexShrink: 0 }}>↗</span>
                </a>
              ))}
            </SettingsSection>

            {/* Social links — quiet footer credit instead of its own card */}
            <div style={{ textAlign: "center", padding: "10px 0 4px", fontSize: 9.5, color: "#a19fbe", fontFamily: "'DM Mono', monospace", lineHeight: 1.5 }}>
              <div>Built by</div>
              <div style={{ color: "#e2e0ff", fontFamily: "Georgia, serif", fontSize: "1.45rem", lineHeight: 1.15, margin: "4px 0 8px" }}>AnnuhFloor</div>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 5px" }}>
                {socialLinks.map(({ href, label }, i) => (
                  <span key={label}>
                    <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "#a78bfa", textDecoration: "none" }}>{label}</a>
                    {i < socialLinks.length - 1 && <span style={{ color: "#3a3858" }}> · </span>}
                  </span>
                ))}
              </div>
              <p style={{ margin: "9px 0 0", font: "0.83rem/1.6 Georgia, serif" }}>
                Thanks for keeping the good nights.<br />
                <a href="https://buymeacoffee.com/annuhfloor" target="_blank" rel="noopener noreferrer" style={{ color: "#b8a1fa", textDecoration: "none" }}>Buy me a coffee</a>
              </p>
              <EasterEgg />
            </div>

        </div>
        </>

      )}

      {whatsNewOpen && releases !== null && releases.length > 0 && (() => {
        const shown = releases;
        const close = closeWhatsNew;
        return (
          <div style={{ position: "fixed", inset: 0, zIndex: 5000, background: "#000000cc", display: "flex", alignItems: "flex-end" }} onClick={close}>
            <div onClick={e => e.stopPropagation()} style={{ width: "100%", background: "#13131f", borderRadius: "16px 16px 0 0", padding: "20px 20px 34px", boxSizing: "border-box", maxHeight: "80vh", display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexShrink: 0 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, color: "#e2e0ff", flex: 1 }}>
                  What's new
                </div>
                <button onClick={close} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1 }}>×</button>
              </div>
              <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch", flex: 1, minHeight: 0 }}>
                {shown.map(r => (
                  <div key={r.version} style={{ marginBottom: 14 }}>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--accent)", marginBottom: 6 }}>
                      v{r.version}{r.date ? ` · ${r.date}` : ''}
                    </div>
                    {r.entries.map((e, i) => (
                      <div key={i} style={{ display: "flex", gap: 7, marginBottom: 5 }}>
                        <span style={{ color: "var(--accent)", fontSize: 12, lineHeight: "18px", flexShrink: 0 }}>•</span>
                        <span style={{ fontSize: 12.5, color: "#c4c2f0", lineHeight: 1.5 }}>{e}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexShrink: 0 }}>
                <a href="https://github.com/HoltropAF/concert_tracker/commits/main/" target="_blank" rel="noopener noreferrer" style={{ flex: 1, border: "1px solid #2e2e50", borderRadius: 10, color: "#9491b8", fontSize: 12, padding: "10px", textAlign: "center", textDecoration: "none", fontFamily: "'DM Mono', monospace" }}>Full history on GitHub ↗</a>
                <button onClick={close} style={{ flex: 1, background: "#a78bfa", border: "none", borderRadius: 10, color: "#0c0c14", fontSize: 13, fontWeight: 700, padding: "10px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}>
                  Got it
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {activeSettingsPage === 'logging' && <>
        <Collapsible title="Show defaults" icon="star" defaultOpen={false} {...sec('g-app')}
          subtitle={{ label: `${local.ratingSystem || 5} stars`, color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
            <PreferenceBlock label="Rating system" sub="Existing ratings are converted automatically" value={String(local.ratingSystem || 5)} options={[{id:"5",label:"5 stars"},{id:"10",label:"10 stars"}]} onChange={handleRatingSystemChange} />
            <SettingsRow label="Default country" sub="Pre-filled when adding a show">
              <input aria-label="e.g. Netherlands" value={local.defaultCountry || ''} onChange={e => lUpdate('defaultCountry', e.target.value)} placeholder="e.g. Netherlands" style={{ background: 'rgba(167,139,250,0.05)', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '6px 10px', fontFamily: "'DM Mono', monospace", fontSize: 12, width: '100%', boxSizing: 'border-box' }} />
            </SettingsRow>
            <PreferenceBlock
              label="Default map view" sub={local.defaultCountry ? `Where the venues map opens` : 'Set a default country above to enable'}
              value={local.mapDefaultRegion === 'country' && local.defaultCountry ? 'country' : 'all'}
              options={[{ id: 'all', label: 'All venues' }, { id: 'country', label: local.defaultCountry || 'My country' }]}
              onChange={v => { if (v === 'country' && !local.defaultCountry) return; lUpdate('mapDefaultRegion', v); }}
              isLast
            />
          </div>
        </Collapsible>

        <Collapsible title="Notifications" icon="bell" defaultOpen={false} {...sec('g-notifications')}>
          <div style={settingsCard}>
            <SettingsRow label="Today’s shows" sub="A bubble on show days. Opens only when you tap it."><SettingsToggle checked={local.notifyTodayShows !== false} onChange={v => lUpdate('notifyTodayShows', v)} /></SettingsRow>
            <SettingsRow label="Artist & member birthdays" sub="A bubble for birthdays saved on artist pages."><SettingsToggle checked={local.notifyBirthdays !== false} onChange={v => lUpdate('notifyBirthdays', v)} /></SettingsRow>
            <SettingsRow label="On this day" sub="Memories of shows you attended on this date."><SettingsToggle checked={local.notifyMemories !== false} onChange={v => lUpdate('notifyMemories', v)} /></SettingsRow>
          </div>
        </Collapsible>

        <Collapsible title="Show day" icon="calendar" defaultOpen={false} {...sec('g-show-day')}>
          <div style={settingsCard}>
            <div style={{padding:'12px 2px 3px',fontSize:13,fontWeight:600,color:'#e2e0ff'}}>Ready to go checklist</div>
            <div style={{padding:'0 2px 6px',fontSize:11,color:'#9491b8'}}>Choose the items shown on upcoming shows and the Today panel.</div>
            {[...new Set([...defaultPreparationItems, ...preparationItems({showChecklistText:local.showChecklistText}), ...preparationItems(local)])].map(item => {
              const selected = preparationItems(local);
              const checked = selected.includes(item);
              return (
                <label key={item} style={{display:'flex',alignItems:'center',justifyContent:'space-between',minHeight:44,gap:10,padding:'6px 2px',borderBottom:'1px solid #1a1a24',color:'#c4c2f0',fontSize:13,cursor:'pointer'}}>
                  {item}
                  <input type="checkbox" role="switch" checked={checked} onChange={e => lUpdate('showChecklistItems', e.target.checked ? [...selected, item] : selected.filter(label => label !== item))} style={{width:18,height:18,accentColor:'#a78bfa'}} />
                </label>
              );
            })}
            <SettingsRow label="VIP time" sub="Show a VIP start row by default. You can override it for a show."><SettingsToggle checked={local.showVipTime!==false} onChange={v=>lUpdate('showVipTime',v)} /></SettingsRow>
          </div>
        </Collapsible>

        <Collapsible title="Setlist" icon="list" defaultOpen={false} {...sec('p-setlist')}
          subtitle={{ label: local.setlistSort === 'album' ? 'By album' : 'Order of the night', color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
          <SettingsRow label="Known vs. discovered live" sub="✓ / ✨ markers on individual songs">
            <SettingsToggle checked={local.showKnownMarkers || false} onChange={checked => { lUpdate("showKnownMarkers", checked); }} />
          </SettingsRow>
          <PreferenceBlock
            label="Default sort" sub="When opening any show's Setlist tab"
            value={local.setlistSort || 'night'}
            options={[{ id: 'night', label: 'Order of the night' }, { id: 'album', label: 'By album' }]}
            onChange={v => { lUpdate('setlistSort', v); }}
          />
          <div style={{ padding: "12px 2px 4px" }}>
            <div style={{ fontSize: 13, color: "#e2e0ff", fontFamily: "'DM Sans', sans-serif", fontWeight: 700, marginBottom: 2 }}>Default filters shown</div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontFamily: "'DM Sans', sans-serif", marginBottom: 8 }}>Surprise/secret songs are always shown, not offered as a filter</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {[['notes','Notes'],['ments','Ments'],['encore','Encore'],['headers','Era headers'],['albums','Albums'],['covers','Covers']].map(([key, label]) => {
                const view = { notes: true, albums: false, ments: true, encore: true, surprise: true, headers: true, covers: true, ...(local.setlistView || {}) };
                const on = view[key] !== false;
                return (
                  <button key={key} onClick={() => { const next = { ...view, [key]: !on }; lUpdate('setlistView', next); }} style={{
                    padding: "5px 11px", borderRadius: 99, fontSize: 11.5, cursor: "pointer",
                    background: on ? "#a78bfa" : "transparent", color: on ? "#0c0c14" : "#c4c2f0",
                    border: `1.5px solid ${on ? "#a78bfa" : "#2e2e48"}`, fontWeight: on ? 700 : 500, fontFamily: "'DM Sans', sans-serif",
                  }}>{label}</button>
                );
              })}
            </div>
          </div>
          </div>
        </Collapsible>

        <h3 style={{ margin: '20px 4px 10px', color: '#c4c2f0', fontSize: 13 }}>Manage categories</h3>

        {(() => {
        const GROUPS = [
          { id: 'music', label: 'Music', icon: 'tag', lists: [
            { key: 'genres', label: 'Genres', items: genres, onRemove: removeGenre, input: newGenre, onInput: setNewGenre, onAdd: addGenre, placeholder: 'Add genre...' },
            { key: 'subgenres', label: 'Subgenres', items: subgenres, onRemove: removeSubgenre, input: newSubgenre, onInput: setNewSubgenre, onAdd: addSubgenre, placeholder: 'Add subgenre...' },
          ] },
          { id: 'show', label: 'The show', icon: 'layout', lists: [
            { key: 'languages', label: 'Languages', items: languages, onRemove: removeLanguage, input: newLanguage, onInput: setNewLanguage, onAdd: addLanguage, placeholder: 'Add language...' },
            { key: 'venueSizes', label: 'Venue sizes', items: venueSizes, onRemove: removeVenueSize, input: newVenueSize, onInput: setNewVenueSize, onAdd: addVenueSize, placeholder: 'Add venue size...' },
          ] },
          { id: 'tickets', label: 'Tickets', icon: 'list', lists: [
            { key: 'ticketTypes', label: 'Ticket types', items: ticketTypes, onRemove: removeTicketType, input: newTicketType, onInput: setNewTicketType, onAdd: addTicketType, placeholder: 'Add ticket type...' },
            { key: 'ticketAddons', label: 'Ticket add-ons', items: ticketAddons, onRemove: removeTicketAddon, input: newTicketAddon, onInput: setNewTicketAddon, onAdd: addTicketAddon, placeholder: 'Add add-on...' },
          ] },
          { id: 'money', label: 'Money', icon: 'card', lists: [
            { key: 'merch', label: 'Merch categories', items: categories, onRemove: removeCategory, input: newCategory, onInput: setNewCategory, onAdd: addCategory, placeholder: 'Add category...' },
            { key: 'otherCosts', label: 'Other cost categories', items: otherCostCategories, onRemove: removeOtherCostCategory, input: newOtherCost, onInput: setNewOtherCost, onAdd: addOtherCostCategory, placeholder: 'Add category...' },
          ] },
        ];

        // * One pass over every show per list: how often each value is actually used,
        // * which configured values are used by nothing, and which values exist on
        // * shows without ever having been saved to the list.
        const usageFor = key => {
          const counts = {};
          concerts.forEach(c => TAG_FIELDS[key].read(c).forEach(v => { counts[v] = (counts[v] || 0) + 1; }));
          return counts;
        };
        // * "Unused" is a nudge, not a verdict. A ticket type like VIP is worth having
        // * in the list before you ever buy one, so anything you've explicitly kept
        // * stops being counted — it stays in the list, it just no longer nags.
        const kept = new Set(local.keptTags || []);
        const keptId = (listKey, value) => `${listKey}:${value}`;
        const toggleKept = (listKey, value) => {
          const id = keptId(listKey, value);
          const next = kept.has(id) ? [...kept].filter(x => x !== id) : [...kept, id];
          lUpdate('keptTags', next);
        };

        const analysis = {};
        GROUPS.forEach(g => g.lists.forEach(l => {
          const counts = usageFor(l.key);
          const configured = new Set(l.items);
          const unsaved = Object.keys(counts).filter(v => !configured.has(v));
          const unused = l.items.filter(v => !counts[v] && !kept.has(keptId(l.key, v)));
          // * Duplicates differ only by case or punctuation — they split your stats
          // * the same way two spellings of a friend's name split a history.
          const buckets = {};
          [...l.items, ...unsaved].forEach(v => {
            const k = tagKey(v);
            if (!k) return;
            (buckets[k] = buckets[k] || []).push(v);
          });
          const dupes = Object.values(buckets).filter(vs => vs.length > 1);
          analysis[l.key] = { counts, unsaved, unused, dupes };
        }));

        const totals = Object.values(analysis).reduce((a, x) => ({
          unsaved: a.unsaved + x.unsaved.length,
          unused: a.unused + x.unused.length,
          dupes: a.dupes + x.dupes.length,
        }), { unsaved: 0, unused: 0, dupes: 0 });

        const tagPill = (list, value, count, kind) => {
          const styles = {
            unsaved: { border: '1px solid #4a3a28', background: '#1a1410', color: '#e0a35f' },
            unused: { border: '1px dashed #3a3858', background: 'none', color: 'var(--text-muted)' },
            kept: { border: '1px solid #2b3a4a', background: '#0e1620', color: '#6f93ad' },
            hot: { border: '1px solid #a78bfa', background: '#241d47', color: '#fff' },
            warm: { border: '1px solid #3a2f66', background: '#0c0c14', color: '#c4c2f0' },
          };
          return (
            <button
              key={`${list.key}-${value}`}
              onClick={() => setTagDetail({ listKey: list.key, label: list.label, value, count, unsaved: kind === 'unsaved', list })}
              title={kind === 'kept' ? 'Kept on purpose — not counted as unused' : undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, borderRadius: 99,
                padding: '4px 10px', fontSize: 11.5, cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
                ...styles[kind],
              }}
            >
              {value}
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, opacity: 0.75 }}>{count}</span>
            </button>
          );
        };

        return (
          <>
            {/* Health line — tells you whether the page needs attention before you
                open anything, which eight closed accordions never could. */}
            {(totals.unsaved > 0 || totals.dupes > 0) ? (
              <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start', background: '#1a1410', border: '1px solid #4a3a28', borderRadius: 10, padding: '11px 13px', marginBottom: 14 }}>
                <span style={{ color: '#e0a35f', fontFamily: "'DM Mono', monospace", fontSize: 12, lineHeight: 1.4 }}>!</span>
                <div style={{ fontSize: 11.5, color: '#e0a35f', lineHeight: 1.55 }}>
                  <b>{[
                    totals.unsaved > 0 && `${totals.unsaved} ${totals.unsaved === 1 ? 'value is' : 'values are'} used in your shows but missing from your lists`,
                    totals.dupes > 0 && `${totals.dupes} possible duplicate${totals.dupes === 1 ? '' : 's'}`,
                  ].filter(Boolean).join(' · ')}</b>
                  <br />Open the group marked below to add or merge them.
                </div>
              </div>
            ) : null}
            {/* Options no show uses yet are normal (most lists start with suggestions), so this is a quiet note, not a warning. */}
            {totals.unused > 0 && (
              <div style={{ fontSize: 11.5, color: '#9491b8', lineHeight: 1.55, margin: '0 2px 14px' }}>
                {totals.unused} {totals.unused === 1 ? 'option' : 'options'} in your lists {totals.unused === 1 ? 'isn’t' : 'aren’t'} used by any show yet.
              </div>
            )}

            {GROUPS.map(g => {
              const gUnsaved = g.lists.reduce((n, l) => n + analysis[l.key].unsaved.length, 0);
              const gUnused = g.lists.reduce((n, l) => n + analysis[l.key].unused.length, 0);
              const gCount = g.lists.reduce((n, l) => n + l.items.length, 0);
              const flag = gUnsaved > 0 ? { label: `${gUnsaved} to add`, color: '#e0a35f' }
                : gUnused > 0 ? { label: `${gUnused} unused`, color: 'var(--text-muted)' }
                : { label: String(gCount), color: 'var(--text-muted)' };
              return (
                <Collapsible key={g.id} title={g.label} icon={g.icon} defaultOpen={false} subtitle={flag} {...sec(g.id)}>
                  <div style={{ background: '#0c0c14', borderRadius: 10, padding: '12px' }}>
                    {g.lists.map((l, li) => {
                      const a = analysis[l.key];
                      const max = Math.max(1, ...Object.values(a.counts));
                      return (
                        <div key={l.key} style={{ marginBottom: li < g.lists.length - 1 ? 18 : 0 }}>
                          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: 8 }}>
                            {l.label} · {l.items.length}
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                            {[...l.items]
                              .sort((x, y) => (a.counts[y] || 0) - (a.counts[x] || 0))
                              .map(v => tagPill(l, v, a.counts[v] || 0,
                                !a.counts[v] ? (kept.has(keptId(l.key, v)) ? 'kept' : 'unused')
                                  : (a.counts[v] / max) > 0.5 ? 'hot' : 'warm'))}
                          </div>

                          {/* Used on shows, never saved to the list — so they don't get
                              offered next time and you end up retyping or mistyping them. */}
                          {a.unsaved.length > 0 && (
                            <div style={{ background: '#13100c', border: '1px solid #3a2f22', borderRadius: 9, padding: '9px 10px', marginBottom: 10 }}>
                              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9.5, color: '#e0a35f', marginBottom: 7, lineHeight: 1.5 }}>
                                On your shows but not in this list — they won't be offered next time
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                                {a.unsaved.map(v => tagPill(l, v, a.counts[v], 'unsaved'))}
                              </div>
                              <button
                                onClick={() => { const next = [...l.items, ...a.unsaved]; lUpdate(settingsKeyFor(l.key), next); }}
                                style={{ background: '#a78bfa', border: 'none', borderRadius: 8, color: '#0c0c14', fontSize: 11, fontWeight: 700, padding: '7px 13px', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}
                              >Add {a.unsaved.length === 1 ? 'it' : `all ${a.unsaved.length}`}</button>
                            </div>
                          )}

                          {a.dupes.length > 0 && (
                            <div style={{ background: '#13100c', border: '1px solid #3a2f22', borderRadius: 9, padding: '9px 10px', marginBottom: 10 }}>
                              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9.5, color: '#e0a35f', marginBottom: 7 }}>
                                These differ only by case or punctuation
                              </div>
                              {a.dupes.map(vs => {
                                const keep = [...vs].sort((x, y) => (a.counts[y] || 0) - (a.counts[x] || 0))[0];
                                const total = vs.reduce((n, v) => n + (a.counts[v] || 0), 0);
                                return (
                                  <div key={vs.join('|')} style={{ marginBottom: 7 }}>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                                      {vs.map(v => tagPill(l, v, a.counts[v] || 0, v === keep ? 'hot' : 'unsaved'))}
                                    </div>
                                    <button
                                      onClick={() => mergeTags(l, vs.filter(v => v !== keep), keep)}
                                      style={{ background: 'none', border: '1px solid #2e2e50', borderRadius: 8, color: '#a78bfa', fontSize: 10.5, padding: '6px 11px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}
                                    >Merge into "{keep}" · {total} show{total === 1 ? '' : 's'}</button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: 8 }}>
                            <input aria-label={l.placeholder}
                              value={l.input}
                              onChange={e => l.onInput(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && l.onAdd()}
                              placeholder={l.placeholder}
                              style={tagInput}
                            />
                            <button onClick={l.onAdd} style={addBtn}>Add</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Collapsible>
              );
            })}

            {/* Tap any tag: what it's on, rename it everywhere, or remove it. */}
            {tagDetail && (() => {
              const a = analysis[tagDetail.listKey];
              const shows = concerts
                .filter(c => TAG_FIELDS[tagDetail.listKey].read(c).includes(tagDetail.value))
                .sort((x, y) => (y.date || '').localeCompare(x.date || ''));
              return (
                <div style={{ position: 'fixed', inset: 0, zIndex: 5000, background: '#000000cc', display: 'flex', alignItems: 'flex-end' }} onClick={() => { setTagDetail(null); setTagRename(''); }}>
                  <div onClick={e => e.stopPropagation()} style={{ width: '100%', background: '#13131f', borderRadius: '16px 16px 0 0', padding: '20px 20px 34px', boxSizing: 'border-box', maxHeight: '80vh', overflowY: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                      <div>
                        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 800, color: '#e2e0ff' }}>{tagDetail.value}</div>
                        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                          {tagDetail.label} · {tagDetail.count} show{tagDetail.count === 1 ? '' : 's'}
                          {tagDetail.unsaved && ' · not in your list'}
                        </div>
                      </div>
                      <button onClick={() => { setTagDetail(null); setTagRename(''); }} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>
                    </div>

                    {shows.length > 0 && (
                      <div style={{ margin: '14px 0', maxHeight: 180, overflowY: 'auto' }}>
                        {shows.slice(0, 40).map(c => (
                          <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: '1px solid #1a1a2e', fontSize: 12 }}>
                            <span style={{ color: '#c4c2f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.artist}</span>
                            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>'{(c.date || '').slice(2, 4)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* ! Rename rewrites the value on every show carrying it. Deleting and
                        ! re-adding never did that — the shows kept the old spelling. */}
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5, marginTop: 14 }}>Rename</div>
                    <input aria-label={tagDetail.value}
                      value={tagRename}
                      onChange={e => setTagRename(e.target.value)}
                      placeholder={tagDetail.value}
                      style={{ width: '100%', boxSizing: 'border-box', background: '#0c0c14', border: '1px solid #2e2e50', borderRadius: 8, color: '#c4c2f0', padding: '9px 12px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, marginBottom: 9 }}
                    />
                    {tagRename.trim() && tagRename.trim() !== tagDetail.value && (
                      <div style={{ background: '#1a1410', border: '1px solid #4a3a28', borderRadius: 8, padding: '8px 10px', fontSize: 11, color: '#e0a35f', lineHeight: 1.5, marginBottom: 9 }}>
                        {tagDetail.count} show{tagDetail.count === 1 ? '' : 's'} will be updated to "{tagRename.trim()}".
                      </div>
                    )}
                    <button
                      onClick={() => mergeTags(tagDetail.list, [tagDetail.value], tagRename.trim())}
                      disabled={!tagRename.trim() || tagRename.trim() === tagDetail.value || tagBusy}
                      style={{
                        width: '100%', borderRadius: 10, padding: '11px', fontSize: 13, fontWeight: 700, marginBottom: 9,
                        border: 'none', fontFamily: "'DM Sans', sans-serif",
                        background: tagRename.trim() && tagRename.trim() !== tagDetail.value && !tagBusy ? '#a78bfa' : '#1f1f35',
                        color: tagRename.trim() && tagRename.trim() !== tagDetail.value && !tagBusy ? '#0c0c14' : '#4a4870',
                        cursor: tagRename.trim() && tagRename.trim() !== tagDetail.value && !tagBusy ? 'pointer' : 'default',
                      }}
                    >{tagBusy ? 'Renaming…' : 'Rename everywhere'}</button>

                    {/* * An option you want available before you've ever used it isn't a
                        * mistake, so unused tags get a way to say "leave this alone"
                        * instead of only a way to delete them. */}
                    {!tagDetail.unsaved && tagDetail.count === 0 && (() => {
                      const isKept = kept.has(keptId(tagDetail.listKey, tagDetail.value));
                      return (
                        <button
                          onClick={() => { toggleKept(tagDetail.listKey, tagDetail.value); setTagDetail(null); setTagRename(''); }}
                          style={{ width: '100%', background: isKept ? 'none' : '#0e1620', border: `1px solid ${isKept ? '#2e2e50' : '#2b3a4a'}`, borderRadius: 10, color: isKept ? '#6b6a8f' : '#6f93ad', fontSize: 12, padding: '10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace", marginBottom: 9 }}
                        >
                          {isKept ? 'Stop keeping it — flag as unused again' : "Keep it — I haven't used it yet"}
                        </button>
                      );
                    })()}

                    {!tagDetail.unsaved && (
                      <button
                        onClick={() => { tagDetail.list.onRemove(tagDetail.value); setTagDetail(null); setTagRename(''); }}
                        style={{ width: '100%', background: 'none', border: '1px solid #2e2e50', borderRadius: 10, color: tagDetail.count > 0 ? '#6b6a8f' : '#f87171', fontSize: 12, padding: '10px', cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}
                      >
                        {tagDetail.count > 0
                          ? `Remove from the list (${tagDetail.count} show${tagDetail.count === 1 ? '' : 's'} keep it)`
                          : 'Remove — used by nothing'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </>
        );
      })()}
      </>}

      {activeSettingsPage === 'appearance' && <>
        <Collapsible title="Fun & motion" icon="star" defaultOpen={false} {...sec('g-fun')}
          subtitle={{ label: funPrefs.animations ? 'Animations on' : 'Animations off', color: 'var(--text-muted)' }}>
          <FunSettings />
        </Collapsible>

        <Collapsible title="Theme & colors" icon="palette" defaultOpen={false} {...sec('p-colors')}
          subtitle={{ label: local.lightMode ? 'Light' : 'Dark', color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
          <PreferenceBlock
            label="Appearance" sub="Same colors, flipped background/text"
            value={local.lightMode ? 'light' : 'dark'}
            options={[{id:'dark',label:'Dark'},{id:'light',label:'Light'}]}
            onChange={v => { const val = v === 'light'; lUpdate('lightMode', val); }}
          />
          {/* * This used to be two pickers — a highlight color and an app color mode —
              * whose effects multiply, because the theme is a hue-rotate filter over
              * the whole app and the accent gets rotated along with everything else.
              * That's why the second one had to carry a subtitle explaining it wasn't
              * the first one. One list of looks now; each entry sets both underneath. */}
          {(() => {
            const THEMES = [
              { id: 'violet', label: 'Violet', color: '#a78bfa', theme: 'purple', accent: 'violet' },
              { id: 'rose',   label: 'Rose',   color: '#fb7185', theme: 'purple', accent: 'rose' },
              { id: 'amber',  label: 'Amber',  color: '#fb923c', theme: 'purple', accent: 'amber' },
              { id: 'sky',    label: 'Sky',    color: '#38bdf8', theme: 'blue',   accent: 'violet' },
              { id: 'green',  label: 'Green',  color: '#34d399', theme: 'green',  accent: 'violet' },
              { id: 'red',    label: 'Red',    color: '#f87171', theme: 'red',    accent: 'violet' },
              { id: 'orange', label: 'Orange', color: '#fb923c', theme: 'orange', accent: 'violet' },
              { id: 'mono',   label: 'Mono',   color: '#9ca3af', theme: 'mono',   accent: 'violet' },
              ...((funPrefs.afterglow || local.accentColor === 'afterglow') ? [{ id: 'afterglow', label: 'Afterglow', color: '#e879f9', theme: 'purple', accent: 'afterglow' }] : []),
            ];
            const curTheme = local.colorTheme || 'purple';
            const curAccent = local.accentColor || 'violet';
            // * Exact match first; an old combination that no longer has an entry falls
            // * back to whatever shares its theme, so nothing reads as unselected.
            const current = THEMES.find(t => t.theme === curTheme && t.accent === curAccent)
              || THEMES.find(t => t.theme === curTheme);
            return (
              <PreferenceBlock
                label="Theme" sub="Recolors the whole app"
                value={current?.id}
                options={THEMES.map(({ id, label, color }) => ({ id, label, color }))}
                onChange={v => {
                  const t = THEMES.find(x => x.id === v);
                  if (!t) return;
                  lUpdate('colorTheme', t.theme);
                  lUpdate('accentColor', t.accent);
                }}
                isLast
              />
            );
          })()}
          </div>
        </Collapsible>

        <Collapsible title="Opening defaults" icon="eye" defaultOpen={false} {...sec('g-open')}
          subtitle={{ label: (defaultViewOptions.find(o => o.id === local.defaultTab) || {}).label || 'Shows', color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
            <SettingsRow label="Show past concerts" sub="On by default when opening app">
              <SettingsToggle checked={local.defaultShowPast === 'open'} onChange={checked => { const v = checked ? 'open' : 'closed'; lUpdate("defaultShowPast", v); }} />
            </SettingsRow>
            <SettingsRow label="Show wishlist" sub="Include want-to-go entries">
              <SettingsToggle checked={local.defaultShowWishlist === 'open'} onChange={checked => { const v = checked ? 'open' : 'closed'; lUpdate("defaultShowWishlist", v); }} />
            </SettingsRow>
            <SettingsRow label="Show upcoming" sub="On by default when opening app">
              <SettingsToggle checked={local.defaultShowUpcoming !== 'closed'} onChange={checked => { const v = checked ? 'open' : 'closed'; lUpdate("defaultShowUpcoming", v); }} />
            </SettingsRow>
            <PreferenceBlock label="Default view" sub="What shows first on open" value={local.defaultTab} options={defaultViewOptions} onChange={v => { lUpdate("defaultTab", v); }} isLast compact />
          </div>
        </Collapsible>

        <Collapsible title="Shows list" icon="card" defaultOpen={false} {...sec('p-cards')}
          subtitle={{ label: `${[local.showVenueOnCards !== false, local.showGenreTagsOnCards !== false, !!local.groupByYear].filter(Boolean).length} of 3`, color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
            <SettingsRow label="Show venue" sub="Display venue name on cards">
              <SettingsToggle checked={local.showVenueOnCards !== false} onChange={checked => { lUpdate("showVenueOnCards", checked); }} />
            </SettingsRow>
            <SettingsRow label="Show genre tags" sub="Tags visible on concert cards">
              <SettingsToggle checked={local.showGenreTagsOnCards !== false} onChange={checked => { lUpdate("showGenreTagsOnCards", checked); }} />
            </SettingsRow>
            <SettingsRow label="Group by year" sub="Year headers in the list">
              <SettingsToggle checked={!!local.groupByYear} onChange={checked => { lUpdate("groupByYear", checked); }} />
            </SettingsRow>
          </div>
        </Collapsible>

        <Collapsible title="Artist pages" icon="layout" defaultOpen={false} {...sec('p-artist')}>
          <div style={settingsCard}>
            <SettingsRow label="Artist page sections" sub="Headliner, support, songs etc. open by default">
              <SettingsToggle checked={local.artistSectionsDefaultOpen || false} onChange={checked => { lUpdate("artistSectionsDefaultOpen", checked); }} />
            </SettingsRow>
            <PreferenceBlock label="Artist photo gallery" sub="How photos show on an artist's page" value={local.artistGalleryStyle || 'strip'} options={[{ id: 'strip', label: 'Strip' }, { id: 'polaroid', label: 'Polaroids' }, { id: 'pinned', label: 'Pinned' }]} onChange={v => { lUpdate("artistGalleryStyle", v); }} isLast compact />
          </div>
        </Collapsible>

        <Collapsible title="Venue details" icon="layout" defaultOpen={false} {...sec('p-venue')}
          subtitle={{ label: `${[local.showVenueParking !== false, local.showVenueTransit !== false, local.showVenueRooms !== false, local.showVenueTags !== false].filter(Boolean).length} of 4`, color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
          <SettingsRow label="Parking" sub="Show the parking link on venue pages">
            <SettingsToggle checked={local.showVenueParking !== false} onChange={checked => { lUpdate("showVenueParking", checked); }} />
          </SettingsRow>
          <SettingsRow label="Public transport" sub="Show the transit link on venue pages">
            <SettingsToggle checked={local.showVenueTransit !== false} onChange={checked => { lUpdate("showVenueTransit", checked); }} />
          </SettingsRow>
          <SettingsRow label="Rooms / stages" sub="Show saved rooms on venue pages">
            <SettingsToggle checked={local.showVenueRooms !== false} onChange={checked => { lUpdate("showVenueRooms", checked); }} />
          </SettingsRow>
          <SettingsRow label="Tags" sub='Show venue tags (e.g. "big venue")'>
            <SettingsToggle checked={local.showVenueTags !== false} onChange={checked => { lUpdate("showVenueTags", checked); }} />
          </SettingsRow>
          </div>
        </Collapsible>

        <Collapsible title="Summary & stats" icon="chart" defaultOpen={false} {...sec('p-stats')}
          subtitle={{ label: local.summaryYear && local.summaryYear !== 'all' ? String(local.summaryYear) : 'All time', color: 'var(--text-muted)' }}>
          <div style={settingsCard}>
          <PreferenceBlock
            label="Summary scope" sub="Default time range on summary page"
            value={local.summaryYear || 'all'}
            options={[{ id: 'all', label: 'All time' }, { id: String(new Date().getFullYear()), label: String(new Date().getFullYear()) }]}
            onChange={v => { lUpdate('summaryYear', v); }}
          />
          <SettingsRow label="Top artists" sub="Rows shown in charts">
            <SettingsStepper value={local.topArtistsRows} onChange={v => { lUpdate("topArtistsRows", v); }} max={6} />
          </SettingsRow>
          <SettingsSliderRow label="Top friends" sub="Rows shown in charts" value={local.topFriendsRows} min={3} max={20} onChange={v => { lUpdate("topFriendsRows", v); }} />
          <SettingsSliderRow label="Top venues" sub="Rows shown in charts" value={local.topVenuesRows} min={3} max={20} onChange={v => { lUpdate("topVenuesRows", v); }} />
          <SettingsSliderRow label="Most expensive" sub="Rows shown in list" value={local.topExpensiveRows} min={3} max={20} onChange={v => { lUpdate("topExpensiveRows", v); }} />
          <SettingsSliderRow label="Songs shown" sub="Default rows in Songs tab" value={local.topSongsRows} min={3} max={50} onChange={v => { lUpdate("topSongsRows", v); }} isLast />
          </div>
        </Collapsible>
      </>}

      {activeSettingsPage === 'connections' && <>
        <SettingsSection title="Spotify" icon="plug" collapsible defaultOpen={false} subtitle={{label:settings.spotifyAccessToken ? "Connected" : local.spotifyClientId ? "Ready to connect" : "Set up Spotify",color:settings.spotifyAccessToken ? "#4ade80" : "#9491b8"}}>
          <div style={{ padding: "14px 16px" }}>
            {(() => {
              const spotifyConnected = Boolean(settings.spotifyAccessToken)
              const dotColor = spotifyConnected ? "#4ade80" : local.spotifyClientId ? "#fbbf24" : "#2e2e4a"
              const statusColor = spotifyConnected ? "#4ade80" : local.spotifyClientId ? "#fbbf24" : "#4a4870"
              const statusLabel = spotifyConnected ? "connected" : local.spotifyClientId ? "client ID set — not connected" : "not configured"
              return (
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: local.spotifyClientId ? 0 : 12 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: "#0d2b12", border: "1px solid #1a4d22", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="#1DB954"><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424a.623.623 0 0 1-.857.207c-2.348-1.435-5.304-1.76-8.785-.964a.623.623 0 0 1-.277-1.215c3.809-.87 7.076-.496 9.712 1.115a.623.623 0 0 1 .207.857zm1.223-2.722a.78.78 0 0 1-1.072.257c-2.687-1.652-6.785-2.131-9.965-1.166a.78.78 0 0 1-.966-.519.781.781 0 0 1 .52-.966c3.632-1.102 8.147-.568 11.226 1.322a.78.78 0 0 1 .257 1.072zm.105-2.835C14.692 8.95 9.375 8.775 6.297 9.71a.937.937 0 1 1-.543-1.793c3.539-1.073 9.425-.866 13.146 1.385a.937.937 0 0 1-.986 1.565z"/></svg>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#e2e0ff", fontFamily: "'DM Sans', sans-serif" }}>Spotify</div>
                <div style={{ fontSize: 11, color: statusColor, fontFamily: "'DM Mono', monospace" }}>{statusLabel}</div>
              </div>
              <div style={{ width: 8, height: 8, borderRadius: 99, background: dotColor, flexShrink: 0 }} />
            </div>
              )
            })()}

            {!local.spotifyClientId && (
              <button onClick={() => setOpenSection(s => s === 'spotify-guide' ? null : 'spotify-guide')} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 11, color: "#a78bfa", fontFamily: "'DM Mono', monospace", textDecoration: "underline", textUnderlineOffset: 2 }}>
                {openSection === 'spotify-guide' ? 'hide setup guide ▲' : 'set up Spotify ▾'}
              </button>
            )}

            {(openSection === 'spotify-guide' || local.spotifyClientId) && (
              <div style={{ marginTop: 14 }}>
                {!local.spotifyClientId && (
                  <ol style={{ paddingLeft: 16, margin: "0 0 12px", color: "#9d9bc0", fontSize: 12, fontFamily: "'DM Mono', monospace", lineHeight: 2 }}>
                    <li>Go to <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer" style={{ color: "#a78bfa" }}>developer.spotify.com ↗</a> and create a free app</li>
                    <li>In the app settings, add <code style={{ background: "#0c0c14", padding: "1px 5px", borderRadius: 4 }}>{window.location.origin}</code> as a <strong>Redirect URI</strong></li>
                    <li>Copy the <strong>Client ID</strong> and paste it below</li>
                  </ol>
                )}
                <input aria-label="Paste Client ID here"
                  value={local.spotifyClientId || ''}
                  onChange={e => lUpdate('spotifyClientId', e.target.value.trim())}
                  placeholder="Paste Client ID here"
                  style={{ width: "100%", boxSizing: "border-box", background: "#0c0c14", border: "1px solid #2e2e50", borderRadius: 8, color: "#c4c2f0", padding: "9px 12px", fontFamily: "'DM Mono', monospace", fontSize: 12 }}
                />
                {local.spotifyClientId && !settings.spotifyAccessToken && (
                  <button onClick={() => lUpdate('spotifyClientId', '')} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", marginTop: 8, fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textDecoration: "underline", textUnderlineOffset: 2 }}>
                    remove
                  </button>
                )}
                {/* Connect / disconnect */}
                {local.spotifyClientId && !settings.spotifyAccessToken && (
                  <button
                    onClick={() => startSpotifyAuth(local.spotifyClientId)}
                    style={{ display: "block", marginTop: 14, width: "100%", padding: "11px", borderRadius: 9, background: "#1DB954", border: "none", color: "#000", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'DM Sans', sans-serif", letterSpacing: "-0.01em" }}
                  >
                    Connect Spotify →
                  </button>
                )}
                {settings.spotifyAccessToken && (
                  <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 12, color: "#4ade80", fontFamily: "'DM Mono', monospace" }}>✓ connected</span>
                    <button
                      onClick={() => {
                        const next = { ...local, spotifyAccessToken: '', spotifyRefreshToken: '', spotifyTokenExpiry: null }
                        setLocal(next)
                        setSaved(false)
                        if (onUpdateAll) onUpdateAll(next)
                      }}
                      style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textDecoration: "underline", textUnderlineOffset: 2 }}
                    >
                      disconnect
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Concert sources" icon="list" collapsible defaultOpen={false}
          subtitle={{ label: `${enabledConcertSources} of 3 enabled`, color: '#9491b8' }}>
          <ConcertSearchSettings settings={local} onChange={value => lUpdate("concertSearchSources", value)} />
        </SettingsSection>
      </>}

      {activeSettingsPage === 'offline' && <>
        <SettingsSection title="Sync & saved tickets" icon="data">
          {librarySync && <p style={{color:'#9491b8',fontSize:12}}>
            {librarySync.pending ? `${librarySync.pending} waiting to sync` : !librarySync.online ? 'Offline' : !librarySync.connected ? 'Reconnecting' : librarySync.error ? 'Library refresh unavailable' : librarySync.syncing ? 'Checking for changes…' : 'Library up to date'}
            {librarySync.connected && (librarySync.pending > 0 || librarySync.error) &&
              <button type="button" disabled={librarySync.syncing} onClick={librarySync.retry} style={{marginLeft:8}}>Sync now</button>}
          </p>}
          <OfflineTicketLibrary account={userEmail || 'guest'} concerts={concerts} />
        </SettingsSection>

        <SettingsSection title="Photos & storage" icon="data" collapsible defaultOpen={false}>
          {librarySync && <OfflinePhotos concerts={concerts} settings={settings} online={librarySync.online} />}
          <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, overflow: "hidden" }}>

            <div style={{ padding: "13px 16px", borderBottom: "1px solid #1f1f35" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: "#e2e0ff", fontWeight: 600 }}>Photo storage</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>
                    {storageInfo ? `${storageInfo.files.length} files · ${formatBytes(storageInfo.used)}` : 'Not checked yet'}
                  </div>
                </div>
                <button onClick={loadStorageInfo} disabled={storageBusy} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)', fontSize: 11, padding: "6px 12px", cursor: storageBusy ? "default" : "pointer", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>
                  {storageBusy ? '…' : storageInfo ? 'Refresh' : 'Check'}
                </button>
              </div>
              {storageInfo && (
                <div style={{ height: 7, borderRadius: 4, background: "#16162a", overflow: "hidden", marginTop: 9 }}>
                  <div style={{ height: "100%", width: `${Math.min(100, (storageInfo.used / STORAGE_BUDGET) * 100)}%`, background: "var(--accent)" }} />
                </div>
              )}
            </div>

            {/* Files with nothing pointing at them — photos whose show was deleted
                before photo deletion existed, or uploads abandoned mid-edit. */}
            {storageInfo && (
              <div style={{ padding: "13px 16px", borderBottom: "1px solid #1f1f35" }}>
                {storageInfo.unsafe ? (
                  <div style={{ display: "flex", gap: 9 }}>
                    <span style={{ color: "#facc15", fontFamily: "'DM Mono', monospace", fontSize: 12, lineHeight: 1.4 }}>!</span>
                    <div style={{ fontSize: 11.5, color: "#e0a35f", lineHeight: 1.55 }}>{storageInfo.unsafe}</div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, color: "#e2e0ff", fontWeight: 600 }}>
                          {storageInfo.orphans.length === 0 ? 'No unused photos' : `${storageInfo.orphans.length} unused photo${storageInfo.orphans.length === 1 ? '' : 's'}`}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>
                          {storageInfo.orphans.length === 0
                            ? `All ${storageInfo.files.length} files are still in use`
                            : `${formatBytes(storageInfo.orphanBytes)} · ${storageInfo.files.length - storageInfo.orphans.length} of ${storageInfo.files.length} files stay`}
                        </div>
                      </div>
                      {storageInfo.orphans.length > 0 && (
                        <button onClick={cleanUpOrphans} disabled={storageBusy} style={{ background: "none", border: "1px solid #4a2828", borderRadius: 8, color: "#f87171", fontSize: 11, padding: "6px 12px", cursor: storageBusy ? "default" : "pointer", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>Clean up</button>
                      )}
                    </div>
                    {/* * Name the files. A count can't be checked; a list can — if you
                        * recognise a photo in here, something is wrong and you'll see
                        * it before anything is deleted rather than afterwards. */}
                    {storageInfo.orphans.length > 0 && (
                      <div style={{ marginTop: 9, maxHeight: 132, overflowY: "auto", background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 8, padding: "8px 10px" }}>
                        {storageInfo.orphans.map(f => (
                          <div key={f.path} style={{ fontFamily: "'DM Mono', monospace", fontSize: 9.5, color: 'var(--text-muted)', lineHeight: 1.8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {f.name} <span style={{ color: "#3a3858" }}>· {formatBytes(f.size)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

          </div>
        </SettingsSection>

        <SettingsSection title="Backup & import" icon="data" collapsible defaultOpen={false} subtitle={backupAge.subtitle}>
          <CompleteBackup concerts={concerts} settings={settings} onSaveConcert={onSaveConcertQuiet} onUpdateAll={onUpdateAll} userEmail={userEmail} />
          <div style={{ background: "#13131f", border: "1px solid #1f1f35", borderRadius: 12, overflow: "hidden" }}>

            {/* Last export — the single most useful line this section can carry.
                Goes amber once it's stale, so the collapsed header is worth a glance. */}
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #1f1f35", display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: backupAge.color, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: "#e2e0ff", fontWeight: 600 }}>{backupAge.title}</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>{backupAge.detail}</div>
              </div>
            </div>

            {/* What an export actually contains — "download a copy" of what, exactly. */}
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #1f1f35" }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 7 }}>In your library</div>
              <div style={{ display: "flex", height: 7, borderRadius: 4, background: "#16162a", overflow: "hidden" }}>
                {dataBreakdown.filter(d => d.n > 0).map(d => (
                  <div key={d.k} style={{ width: `${(d.n / dataBreakdown.reduce((s, x) => s + x.n, 0)) * 100}%`, background: d.c }} />
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "5px 11px", marginTop: 7, fontFamily: "'DM Mono', monospace", fontSize: 9, color: 'var(--text-muted)' }}>
                {dataBreakdown.filter(d => d.n > 0).map(d => (
                  <span key={d.k}><span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: d.c, marginRight: 4 }} />{d.n} {d.k}</span>
                ))}
              </div>
              {photoCount > 0 && (
                <div style={{ marginTop: 9, padding: "8px 10px", background: "#1a1410", border: "1px solid #4a3a28", borderRadius: 8, fontFamily: "'DM Mono', monospace", fontSize: 9.5, color: "#e0a35f", lineHeight: 1.5 }}>
                  ! {photoCount === 1 ? 'Your photo is' : `Your ${photoCount} photos are`} stored separately and {photoCount === 1 ? 'is' : 'are'} <b>not</b> included in an export.
                </div>
              )}
            </div>

            {/* Export */}
            <div style={{ padding: "14px 16px", borderBottom: "1px solid #1f1f35" }}>
              <div style={{ marginBottom: 10 }}>
                <div style={{ color: "#c4c2f0", fontSize: 12, fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}>Export</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>Export concert records. Settings and photo files are not included.</div>
              </div>
              {/* Scope — everything, or a slice worth sharing on its own. */}
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10 }}>
                {[
                  { id: 'all', label: 'Everything' },
                  { id: 'year', label: String(new Date().getFullYear()) },
                  { id: 'photos', label: 'With photos' },
                ].map(o => (
                  <button key={o.id} onClick={() => setExportScope(o.id)} style={{
                    padding: "4px 10px", borderRadius: 99, fontSize: 11, cursor: "pointer",
                    background: exportScope === o.id ? "#a78bfa" : "#0c0c14",
                    color: exportScope === o.id ? "#0c0c14" : "#6b6a8f",
                    border: `1px solid ${exportScope === o.id ? "#a78bfa" : "#1f1f35"}`,
                    fontFamily: "'DM Mono', monospace", fontWeight: exportScope === o.id ? 700 : 400,
                  }}>{o.label}</button>
                ))}
                <span style={{ alignSelf: "center", fontSize: 9.5, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>{exportRows.length} shows</span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={handleXlsxExport} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "#1a1a30", border: "1px solid #a78bfa", color: "#a78bfa", fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>↓ XLSX</button>
                {!exportData
                  ? <button onClick={handleExport} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "none", border: "1px solid #2e2e50", color: "#c4c2f0", fontFamily: "'DM Mono', monospace" }}>Preview JSON</button>
                  : <button onClick={() => setExportData(null)} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "none", border: "1px solid #1f1f35", color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>Close</button>
                }
              </div>
              {exportData && (
                <div style={{ marginTop: 10 }}>
                  <textarea readOnly value={exportData} rows={3} style={{ width: "100%", background: "rgba(167,139,250,0.05)", border: "1px solid #1f1f35", borderRadius: 8, color: 'var(--text-muted)', padding: "10px", fontSize: 10, fontFamily: "'DM Mono', monospace", resize: "none", boxSizing: "border-box", marginBottom: 8 }} />
                  <button onClick={handleCopy} style={{ width: "100%", padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: exportStatus === "copied" ? "#a78bfa" : "#1a1a30", border: `1px solid ${exportStatus === "copied" ? "#a78bfa" : "#2e2e50"}`, color: exportStatus === "copied" ? "#0c0c14" : "#a78bfa", fontFamily: "'DM Sans', sans-serif", fontWeight: 600 }}>{exportStatus === "copied" ? "Copied ✓" : "Copy to clipboard"}</button>
                </div>
              )}
            </div>

            {/* Import */}
            <div style={{ padding: "14px 16px" }}>
              <input type="file" accept=".json" id="import-json" onChange={handleFileImport} style={{ display: "none" }} />
              <input type="file" accept=".csv" id="import-csv" onChange={handleFileImport} style={{ display: "none" }} />
              <input type="file" accept=".xlsx" id="import-xlsx" onChange={handleXlsxImport} style={{ display: "none" }} />
              <div style={{ marginBottom: 10 }}>
                <div style={{ color: "#c4c2f0", fontSize: 12, fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}>Import</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 2 }}>Load concerts from a file</div>
              </div>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <button onClick={() => document.getElementById('import-xlsx').click()} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "#1a1a30", border: "1px solid #a78bfa", color: "#a78bfa", fontFamily: "'DM Mono', monospace", fontWeight: 700 }}>↑ XLSX</button>
                <button onClick={() => document.getElementById('import-json').click()} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "none", border: "1px solid #2e2e50", color: "#c4c2f0", fontFamily: "'DM Mono', monospace" }}>↑ JSON</button>
                <button onClick={() => document.getElementById('import-csv').click()} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "none", border: "1px solid #2e2e50", color: "#c4c2f0", fontFamily: "'DM Mono', monospace" }}>↑ CSV</button>
              </div>
              <button onClick={() => setShowAdvancedImport(v => !v)} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 10, fontFamily: "'DM Mono', monospace", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ fontSize: 9 }}>{showAdvancedImport ? "▾" : "▸"}</span> advanced options
              </button>
            </div>

            {/* Advanced: paste JSON + templates */}
            {showAdvancedImport && (
              <div style={{ padding: "14px 16px", borderTop: "1px solid #1f1f35" }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 8 }}>Paste JSON directly</div>
                <textarea aria-label="Paste JSON here..." value={importText} onChange={e => setImportText(e.target.value)} placeholder="Paste JSON here..." rows={2} style={{ width: "100%", background: "rgba(167,139,250,0.05)", border: `1px solid ${importStatus === "error" ? "#f472b6" : "#1f1f35"}`, borderRadius: 8, color: "#c4c2f0", padding: "10px", fontSize: 10, fontFamily: "'DM Mono', monospace", resize: "none", boxSizing: "border-box", marginBottom: 8 }} />
                <button onClick={handleImport} disabled={!importText.trim()} style={{ width: "100%", padding: "9px", borderRadius: 8, fontSize: 12, cursor: importText.trim() ? "pointer" : "not-allowed", background: "none", border: "1px solid #1f1f35", color: importText.trim() ? "#c4c2f0" : "#2e2e4a", fontFamily: "'DM Sans', sans-serif", marginBottom: 14 }}>Restore from paste</button>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 8 }}>Download blank templates</div>
                <div style={{ display: "flex", gap: 8 }}>
                  {[
                    { label: "CSV template", fn: () => {
                      const headers = ['ID','Date','Artist','Venue','Room','City','Country','Type','Tour','Genre','SubGenre','Language','Rating','TicketPrice','Friends','Solo','VenueSize','SeenAs','Notes'];
                      const example = ['c-example','2024-01-15','Artist Name','Venue Name','','City','Country','concert','Tour Name','Pop','','English','5','50','Friend One; Friend Two','','Large','Headliner','Great show'];
                      const csv = [headers.join(','), example.map(v => `"${v}"`).join(',')].join('\n');
                      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'settracker-template.csv'; a.click();
                    }},
                    { label: "JSON template", fn: () => {
                      const template = JSON.stringify([{ id: "c-example", date: "2024-01-15", artist: "Artist Name", venue: "Venue Name", room: "", city: "City", country: "Country", type: "concert", tour: "Tour Name", genre: "Pop", subgenre: "", language: ["English"], rating: 5, ticketPrice: 50, friends: ["Friend One"], solo: false, venueSize: "Large", seenAs: "Headliner", notes: "Great show", merch: [], support: [] }], null, 2);
                      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([template], { type: 'application/json' })); a.download = 'settracker-template.json'; a.click();
                    }},
                  ].map(({ label, fn }) => (
                    <button key={label} onClick={fn} style={{ flex: 1, padding: "8px", borderRadius: 8, fontSize: 11, cursor: "pointer", background: "none", border: "1px solid #1f1f35", color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>↓ {label}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Import preview — nothing is written until this is confirmed. */}
            {pendingImport && (
              <div style={{ padding: "14px 16px", borderTop: "1px solid #1f1f35", background: "#10101c" }}>
                <div style={{ fontSize: 12, color: "#e2e0ff", fontWeight: 600, marginBottom: 9 }}>Ready to import</div>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, lineHeight: 1.8 }}>
                  <div style={{ color: "#34d399" }}>+ {pendingImport.added} new show{pendingImport.added === 1 ? '' : 's'}</div>
                  {pendingImport.changed > 0 && <div style={{ color: "#facc15" }}>~ {pendingImport.changed} already here, with differences</div>}
                  {pendingImport.unchanged > 0 && <div style={{ color: 'var(--text-muted)' }}>· {pendingImport.unchanged} identical</div>}
                  {pendingImport.skipped > 0 && <div style={{ color: "#f87171" }}>× {pendingImport.skipped} unreadable row{pendingImport.skipped === 1 ? '' : 's'}</div>}
                </div>

                {pendingImport.changed > 0 && (
                  <div style={{ marginTop: 11 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 6 }}>For shows that already exist</div>
                    <div style={{ display: "flex", gap: 5 }}>
                      {[{ id: 'merge', label: 'Keep mine' }, { id: 'replace', label: "Use the file's" }].map(o => (
                        <button key={o.id} onClick={() => setImportMode(o.id)} style={{
                          flex: 1, padding: "7px 10px", borderRadius: 8, fontSize: 11, cursor: "pointer",
                          background: importMode === o.id ? "#a78bfa" : "#0c0c14",
                          color: importMode === o.id ? "#0c0c14" : "#6b6a8f",
                          border: `1px solid ${importMode === o.id ? "#a78bfa" : "#1f1f35"}`,
                          fontFamily: "'DM Mono', monospace", fontWeight: importMode === o.id ? 700 : 400,
                        }}>{o.label}</button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button onClick={() => setPendingImport(null)} style={{ flex: 1, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "none", border: "1px solid #2e2e50", color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>Cancel</button>
                  <button
                    onClick={async () => { const p = pendingImport; setPendingImport(null); await doImport(p.rows, importMode); }}
                    style={{ flex: 2, padding: "9px", borderRadius: 8, fontSize: 12, cursor: "pointer", background: "#a78bfa", border: "none", color: "#0c0c14", fontFamily: "'DM Sans', sans-serif", fontWeight: 700 }}
                  >Import {importMode === 'merge' ? pendingImport.added : pendingImport.added + pendingImport.changed}</button>
                </div>
              </div>
            )}

            {/* Import result */}
            {(importStatus || importReport) && (
              <div style={{ padding: "0 16px 14px" }}>
                {importStatus === "success" && <div style={{ fontSize: 11, color: "#a78bfa", marginBottom: 8 }}>{importMessage}</div>}
                {importStatus === "error" && <div style={{ fontSize: 11, color: "#f472b6", marginBottom: 8, lineHeight: 1.5 }}>{importMessage}</div>}
                {importReport && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                    {[["Rows", importReport.total], ["Saved", importReport.imported], ["Skipped", importReport.skipped], ["Failed", importReport.failed]].map(([label, value]) => (
                      <div key={label} style={{ background: "#0c0c14", border: "1px solid #1f1f35", borderRadius: 8, padding: "7px 4px", textAlign: "center" }}>
                        <div style={{ color: label === "Failed" && value > 0 ? "#f472b6" : "#a78bfa", fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 800, lineHeight: 1 }}>{value}</div>
                        <div style={{ color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", fontSize: 8, textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 3 }}>{label}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </SettingsSection>

        <SettingsSection title="Delete all data" icon="data" collapsible defaultOpen={false}>
          <div style={{ background: "#13131f", border: "1px solid #4a2828", borderRadius: 12, overflow: "hidden" }}>
            <div style={{ padding: "13px 16px", background: "#1a1214" }}>
              <div style={{ fontSize: 11.5, color: "#c4c2f0", lineHeight: 1.55, marginBottom: 10 }}>
                Deletes {concerts.length} show{concerts.length === 1 ? '' : 's'}{photoCount > 0 ? `, ${photoCount} photo${photoCount === 1 ? '' : 's'}` : ''} and every setting. This cannot be undone — export first.
              </div>
              <input aria-label="type DELETE to confirm"
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder="type DELETE to confirm"
                style={{ width: "100%", boxSizing: "border-box", background: "#0c0c14", border: "1px solid #4a2828", borderRadius: 8, color: "#c4c2f0", padding: "8px 11px", fontFamily: "'DM Mono', monospace", fontSize: 12, marginBottom: 9 }}
              />
              <button
                onClick={handleDeleteEverything}
                disabled={deleteConfirm !== 'DELETE' || deleteBusy}
                style={{
                  width: "100%", padding: "10px", borderRadius: 8, fontSize: 12.5, fontWeight: 700,
                  cursor: deleteConfirm === 'DELETE' && !deleteBusy ? "pointer" : "default",
                  background: deleteConfirm === 'DELETE' && !deleteBusy ? "#b91c1c" : "#2a1a1a",
                  border: "none", color: deleteConfirm === 'DELETE' && !deleteBusy ? "#fff" : "#6b6a8f",
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >{deleteBusy ? 'Deleting…' : 'Delete everything'}</button>
            </div>
          </div>
        </SettingsSection>
      </>}

      {activeSettingsPage === 'account' && <>
        <SettingsSection title="Profile" icon="person">
          {(() => {
            const openEdit = () => {
              setInitialsInput(local.userInitials || (userEmail === 'guest' ? '' : (userEmail || "ST").slice(0, 2).toUpperCase()));
              setEditingInitials(true);
            };
            return (
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 4px" }}>
                <button onClick={openEdit} aria-label="Edit your initials and name" style={{ position: "relative", flexShrink: 0, background: "none", border: "none", padding: 0, cursor: "pointer" }}>
                  <div style={{ width: 40, height: 40, borderRadius: 99, background: "#201a34", border: "1px solid #3d2f6b", color: "#a78bfa", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Mono', monospace", fontWeight: 700, fontSize: 13, letterSpacing: "0.05em" }}>
                    {local.userInitials || (userEmail === 'guest' ? '?' : (userEmail || "ST").slice(0, 2).toUpperCase())}
                  </div>
                  <span style={{ position: "absolute", bottom: -3, right: -3, width: 16, height: 16, borderRadius: 99, background: "#30284d", border: "1px solid #5e4c8f", color: "#a78bfa", fontSize: 9, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>✎</span>
                </button>
                <button onClick={openEdit} style={{ flex: 1, minWidth: 0, background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}>
                  {local.userName
                    ? <div style={{ color: "#e2e0ff", fontSize: 13, fontFamily: "'DM Sans', sans-serif", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{local.userName}</div>
                    : <div style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: "'DM Mono', monospace" }}>+ add name</div>
                  }
                  <div style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: "'DM Mono', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>
                    {userEmail === 'guest' ? 'guest mode · data stored locally' : userEmail}
                  </div>
                </button>
                <button onClick={onSignOut} style={{ background: "none", border: "1px solid #2e2e50", borderRadius: 8, color: 'var(--text-muted)', fontSize: 11, padding: "7px 14px", cursor: "pointer", fontFamily: "'DM Mono', monospace", flexShrink: 0 }}>
                  {userEmail === 'guest' ? 'Exit' : 'Sign out'}
                </button>
              </div>
            );
          })()}
          <BirthdayField value={local.birthday} onChange={v => lUpdate('birthday', v)} />
        </SettingsSection>

        {/* Profile edit bottom sheet */}
        {editingInitials && (
          <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "#000000cc", display: "flex", alignItems: "flex-end" }}>
            <div style={{ width: "100%", background: "#13131f", borderRadius: "16px 16px 0 0", padding: "20px 20px 40px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: "#e2e0ff" }}>Edit profile</div>
                <button onClick={() => setEditingInitials(false)} style={{ background: "none", border: "none", color: 'var(--text-muted)', fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1 }}>×</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
                <div style={{ width: 52, height: 52, borderRadius: 99, background: "#201a34", border: "1px solid #3d2f6b", color: "#a78bfa", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Mono', monospace", fontWeight: 700, fontSize: 16, letterSpacing: "0.05em", flexShrink: 0 }}>
                  {initialsInput.slice(0, 3) || "?"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Initials</div>
                  <input aria-label="e.g. AF"
                    value={initialsInput}
                    onChange={e => setInitialsInput(e.target.value.toUpperCase().slice(0, 3))}
                    placeholder="e.g. AF"
                    maxLength={3}
                    autoFocus
                    style={{ width: "100%", boxSizing: "border-box", background: "#0c0c14", border: "1px solid #2e2e50", borderRadius: 8, color: "#c4c2f0", padding: "9px 12px", fontFamily: "'DM Mono', monospace", fontSize: 16, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}
                  />
                </div>
              </div>
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Name</div>
                <input aria-label="e.g. Annuh Floor"
                  value={local.userName || ""}
                  onChange={e => lUpdate("userName", e.target.value)}
                  placeholder="e.g. Annuh Floor"
                  style={{ width: "100%", boxSizing: "border-box", background: "#0c0c14", border: "1px solid #2e2e50", borderRadius: 8, color: "#c4c2f0", padding: "9px 12px", fontFamily: "'DM Sans', sans-serif", fontSize: 13 }}
                />
              </div>
              <button onClick={() => {
                const val = initialsInput.trim().slice(0, 3);
                lUpdate("userInitials", val);
                lUpdate("userName", local.userName || "");
                setEditingInitials(false);
              }} style={{ width: "100%", background: "#a78bfa", border: "none", borderRadius: 10, color: "#0c0c14", fontSize: 14, fontWeight: 700, padding: "12px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}>Save</button>
            </div>
          </div>
        )}


      </>}

    </div>
  );
}

// ============================================================
// MAIN APP
// * Top-level shell: nav bar, view routing, add-concert sheet,
// * search/filter state, toast host, and back-button wiring.
// ============================================================

// One accordion row in the Shows filter panel. Openness is controlled by the shared
// `openId` so only one filter category can be expanded at a time; `activeLabel`
// shows the current selection as a pill when the group is collapsed.
function FilterGroup({ id, label, activeLabel, openId, onToggle, children }) {
  const open = openId === id;
  return (
    <div style={{ marginBottom: 8, borderBottom: '1px solid #1f1f35', paddingBottom: open ? 10 : 8 }}>
      <button onClick={() => onToggle(open ? null : id)} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 10, color: activeLabel ? '#a78bfa' : '#6b6a8f', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: activeLabel ? 700 : 400 }}>{label}</span>
          {activeLabel && <span style={{ fontSize: 10, color: '#0c0c14', fontFamily: "'DM Mono', monospace", background: '#a78bfa', borderRadius: 99, padding: '1px 7px' }}>{activeLabel}</span>}
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'none', display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
      </button>
      {open && <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 5 }}>{children}</div>}
    </div>
  );
}

// The app shell and the only export. Owns navigation, the Shows list's search /
// filter / sort state, the add-show flow, toasts and the theme filter, and renders
// one of the big views into a single scroll container (#content-scroll).
//
// * Fully controlled: it holds no concert or settings data of its own. `concerts`
// * and `settings` come from App (Supabase-backed or localStorage in guest mode),
// * and every mutation goes back out through onSaveConcert / onDeleteConcert /
// * onUpdateSetting / onUpdateSettings.
// * `settingsLoaded` distinguishes "still defaults" from "really yours" and gates
// * anything that would be wrong under defaults — currently the onboarding tour.
export default function ConcertTracker(props) {
  return <><FunLayer /><NavigationMemory key={props.userEmail||'local'}><WishlistUpdateProvider key={props.userEmail||'local'} settings={props.settings} concerts={props.concerts} account={props.userEmail} ready={props.settingsLoaded} online={props.librarySync?.online}><ConcertTrackerContent {...props} /></WishlistUpdateProvider></NavigationMemory></>
}

function safeExternalUrl(value) {
  try {const url=new URL(value);return ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null}catch{return null}
}

function EveningPlanFields({ concert, inputStyle, onChange }) {
  const rows = eveningPlanRows(concert, isOnline(concert));
  const fieldStyle = { ...inputStyle, marginTop: 4, minWidth: 0, fontSize: 16 };
  const buttonStyle = { background: 'none', border: 0, color: '#a78bfa', minHeight: 44, cursor: 'pointer', padding: 0, fontSize: 12 };
  const update = (id, key, value) => onChange(rows.map(row => row.id === id ? { ...row, [key]: value } : row));
  return <div style={{ marginBottom: 14, color: '#c4c2f0', fontSize: 13 }}>
    <strong>Your evening</strong>
    {rows.map((row, index) => <div key={row.id} style={{ padding: '10px 0', borderBottom: '1px solid #25243a' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(90px, 1fr) minmax(0, 2fr)', gap: 8 }}>
        <label>Time<input type="time" value={row.time || ''} onChange={e => update(row.id, 'time', e.target.value)} style={{ ...fieldStyle, paddingInline: 6 }} /></label>
        <label>Plan<input value={row.label || ''} onChange={e => update(row.id, 'label', e.target.value)} placeholder="e.g. Meet at the entrance" style={fieldStyle} /></label>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <details style={{ flex: 1, minWidth: 0 }}>
          <summary style={{ cursor: 'pointer', padding: '13px 0', color: '#a78bfa', fontSize: 12 }}>Advanced options</summary>
          <div style={{ display: 'grid', gap: 8, paddingBottom: 4 }}>
            <label>Notes<textarea rows={2} value={row.note || ''} onChange={e => update(row.id, 'note', e.target.value)} style={{ ...fieldStyle, resize: 'vertical' }} /></label>
            <label>Link<input type="url" value={row.link || ''} onChange={e => update(row.id, 'link', e.target.value)} placeholder="https://…" style={fieldStyle} /></label>
            <label>Link text<input value={row.linkText || ''} onChange={e => update(row.id, 'linkText', e.target.value)} placeholder="e.g. Directions" style={fieldStyle} /></label>
          </div>
        </details>
        <button type="button" aria-label={`Remove evening row ${index + 1}`} onClick={() => onChange(rows.filter(item => item.id !== row.id))} style={buttonStyle}>Remove</button>
      </div>
    </div>)}
    <button type="button" onClick={() => onChange([...rows, { id: window.crypto.randomUUID(), time: '', label: '' }])} style={buttonStyle}>+ Add row</button>
  </div>;
}

function UpcomingEvening({concert,online,onEdit}) {
  const stops = eveningStops(concert, online);

  return (
    <section aria-label="Your evening">
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginLeft:12}}>
        <h2 style={{fontFamily:"'Syne', sans-serif",fontSize:16,color:'#e2e0ff'}}>Your evening</h2>
        <button type="button" onClick={onEdit} style={{background:'none',border:0,color:'#a78bfa',minHeight:44,fontSize:12}}>Edit plans</button>
      </div>
      {stops.length > 0 && <ol style={{listStyle:'none',margin:'4px 0 0 12px',padding:0}}>
        {stops.map(stop => (
          <li key={stop.key} style={{display:'grid',gridTemplateColumns:'44px 16px minmax(0, 1fr)',columnGap:8,color:'#c4c2f0',fontSize:13}}>
            <span style={{padding:'7px 0',textAlign:'right',fontFamily:"'DM Mono', monospace",color:'#a78bfa',fontSize:12,lineHeight:'22px'}}>{stop.time}</span>
            <span aria-hidden="true" style={{position:'relative',justifySelf:'center',width:1,background:'#594782'}}>
              <span style={{position:'absolute',left:'50%',top:18,transform:'translate(-50%, -50%)',width:9,height:9,borderRadius:'50%',background:'#a78bfa',border:'2px solid #0c0c14'}} />
            </span>
            <div style={{minWidth:0,padding:'7px 0',overflowWrap:'anywhere'}}>
              <div style={{lineHeight:'22px'}}>{stop.label}</div>
              {stop.note && <div style={{color:'#9491b8',fontSize:12,whiteSpace:'pre-wrap'}}>{stop.note}</div>}
              {safeExternalUrl(stop.link) && <a href={safeExternalUrl(stop.link)} target="_blank" rel="noopener noreferrer" style={{display:'inline-flex',alignItems:'center',minHeight:32,color:'#a78bfa',fontSize:12,textDecoration:'none'}}>{stop.linkText?.trim() || 'Open link'} ↗</a>}
            </div>
          </li>
        ))}
      </ol>}
    </section>
  );
}

function UpcomingShowOverview({concert,settings}) {
  const companions = getFriends(concert);
  const notes = concert.notes?.trim();
  return (
    <section aria-label="Show plans">
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap',padding:'12px 0',borderTop:'1px solid #25243a',borderBottom:'1px solid #25243a'}}>
        <span style={{fontSize:12,color:'#9491b8'}}>Going with</span>
        <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:10}}>
          {companions.length ? companions.map(name => (
            <span key={name} style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:13,color:'#c4c2f0'}}><FriendAvatar name={name} size={26} />{name}</span>
          )) : <span style={{fontSize:13,color:'#9491b8'}}>{concert.solo ? 'Going solo' : 'Add companions or choose solo'}</span>}
        </div>
      </div>
      {notes && <div style={{borderLeft:'3px solid #a78bfa',background:'#13131f',borderRadius:'0 9px 9px 0',padding:'12px 14px',marginTop:14}}>
        <div style={{fontSize:12,fontWeight:700,color:'#e2e0ff',marginBottom:5}}>Notes for the day</div>
        <div style={{fontSize:13,lineHeight:1.6,color:'#9491b8',whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{notes}</div>
      </div>}
      <ShowPreparationChecklist key={concert.id} concert={concert} settings={settings} />
    </section>
  );
}

function ScheduleReviewLink({ concert, settings, onOpen }) {
  const [, refresh] = useState(0);
  const { key } = scheduleRequest(concert,settings);
  useEffect(() => {
    const update = event => { if (event.detail === key) refresh(n => n + 1); };
    window.addEventListener(scheduleUpdatedEvent,update);
    return () => window.removeEventListener(scheduleUpdatedEvent,update);
  }, [key]);
  if (!hasScheduleSuggestions(concert,settings,cachedSchedule(key)?.result)) return null;
  return <button type="button" onClick={onOpen} style={{ minHeight:44, textAlign:'left', padding:'8px 12px', background:'#13131f', border:'1px solid #2e2e50', borderRadius:8, color:'#a78bfa', cursor:'pointer' }}>Review found times and support acts ›</button>;
}

function ShowPreparationChecklist({concert,settings}) {
  const key='showPreparation:'+concert.id;
  const [checked,setChecked]=useState(()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {}}});
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(checked))}catch{}},[key,checked]);
  const items=preparationItems(settings);
  if(!items.length)return null;
  return <details style={{marginTop:8,color:'#c4c2f0',fontSize:13}}><summary style={{padding:'10px 0',cursor:'pointer'}}>Ready to go?</summary>{items.map(label=><label key={label} style={{display:'flex',alignItems:'center',gap:10,minHeight:44,color:'#9491b8'}}><input type="checkbox" checked={!!checked[label]} onChange={e=>setChecked(old=>({...old,[label]:e.target.checked}))} style={{accentColor:'#a78bfa'}} />{label}</label>)}</details>
}

function DayNotifications({ todayShows, memories, birthdays, settings, ticketAccount, now, showToday, setShowToday, onOpen, onArtist }) {
  const [panel, setPanel] = useState(null);
  const count = Number(todayShows.length > 0) + Number(memories.length > 0) + Number(birthdays.length > 0);
  useBackButton(() => setPanel(null), count > 0 && panel !== null);
  useEffect(() => { if (!count) setPanel(null); }, [count]);
  if (!count) return null;
  const openToday = () => { setPanel(null); setShowToday(true); };
  const openMemory = concert => { setPanel(null); onOpen(concert); };
  const choose = () => {
    if (count > 1) setPanel('choose');
    else if (todayShows.length) openToday();
    else setPanel(birthdays.length ? 'birthdays' : 'memories');
  };
  return <>
    <button type="button" aria-label={count > 1 ? 'Today’s notifications' : todayShows.length ? "Today's shows" : birthdays.length ? 'Birthdays today' : 'On this day'}
      onClick={choose} style={{position:'fixed',bottom:'calc(84px + env(safe-area-inset-bottom,0px))',right:'max(16px, calc((100vw - 480px) / 2 + 16px))',zIndex:80,border:'1px solid #bba4ed',borderRadius:99,background:'#a78bfa',color:'#0c0c14',minHeight:52,padding:'0 16px',boxShadow:'0 4px 18px #0005',fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',gap:8}}>
      {count > 1 ? <><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg><span style={{borderRadius:99,background:'#0c0c14',color:'#e2e0ff',fontSize:11,minWidth:20,padding:'2px 4px'}}>{count}</span></>
        : todayShows.length ? '♫ Today' : birthdays.length ? '🎂 Birthdays' : '✧ On this day'}
    </button>
    {panel && <ShowControlSheet title={panel === 'choose' ? 'Today’s notifications' : panel === 'birthdays' ? 'Birthdays today' : 'On this day'} onClose={() => setPanel(null)}>
      {panel === 'choose' && todayShows.length > 0 && <button type="button" onClick={openToday} style={{width:'100%',minHeight:48,background:'none',border:0,borderBottom:'1px solid #25243a',color:'#c4c2f0',textAlign:'left',fontSize:14,cursor:'pointer'}}>♫ Today’s show{todayShows.length > 1 ? 's' : ''} <span style={{float:'right'}}>›</span></button>}
      {panel === 'choose' && memories.length > 0 && <button type="button" onClick={() => setPanel('memories')} style={{width:'100%',minHeight:48,background:'none',border:0,color:'#c4c2f0',textAlign:'left',fontSize:14,cursor:'pointer'}}>✧ On this day <span style={{float:'right'}}>›</span></button>}
      {panel === 'choose' && birthdays.length > 0 && <button type="button" onClick={() => setPanel('birthdays')} style={{width:'100%',minHeight:48,background:'none',border:0,color:'#c4c2f0',textAlign:'left',fontSize:14,cursor:'pointer'}}>🎂 Birthdays <span style={{float:'right'}}>{birthdays.length} ›</span></button>}
      {panel === 'birthdays' && birthdays.map(birthday => <button key={birthday.key} type="button" onClick={() => { setPanel(null); onArtist(birthday.artist); }} style={{width:'100%',minHeight:54,background:'none',border:0,borderBottom:'1px solid #25243a',textAlign:'left',color:'#c4c2f0',cursor:'pointer'}}>
        <strong style={{fontSize:14}}>{birthday.name}’s birthday</strong>
        <span style={{display:'block',marginTop:3,color:'#9491b8',fontSize:12}}>{birthday.artist} · Open artist ›</span>
      </button>)}
      {panel === 'memories' && memories.map(concert => <button key={concert.id} type="button" onClick={() => openMemory(concert)} style={{width:'100%',minHeight:54,background:'none',border:0,borderBottom:'1px solid #25243a',textAlign:'left',color:'#c4c2f0',cursor:'pointer'}}>
        <strong style={{fontSize:14}}>{concert.artist}</strong>
        <span style={{display:'block',marginTop:3,color:'#9491b8',fontSize:12}}>{now.getFullYear() - Number(concert.date.slice(0,4))} year{now.getFullYear() - Number(concert.date.slice(0,4)) === 1 ? '' : 's'} ago{concert.venue ? ' · ' + concert.venue : ''}</span>
      </button>)}
    </ShowControlSheet>}
    {showToday && todayShows.length > 0 && <TodayShowPanel concerts={todayShows} settings={settings} ticketAccount={ticketAccount} now={now} onClose={() => setShowToday(false)} onOpen={onOpen} />}
  </>;
}

function TodayShowPanel({concerts,settings,ticketAccount,onOpen,onClose,now}) {
  useBackButton(onClose,true);
  const [chosenId,setChosenId]=useState(null);
  const concert=concerts.find(c=>c.id===chosenId)||concerts[0];
  const [tickets,setTickets]=useState(null);
  const [ticketView,setTicketView]=useState(null);
  useBackButton(()=>setTicketView(null),ticketView!==null);
  useEffect(()=>{
    if(!concert) return;
    let active=true;
    listTicketFiles(ticketAccount,concert.id).then(files=>{
      if(active)setTickets({showId:concert.id,files});
    }).catch(()=>{});
    return()=>{active=false};
  },[ticketAccount,concert?.id]);
  if(!concert)return null;
  const files=tickets?.showId===concert.id?tickets.files:[];
  const photoKey=Object.keys(settings.artistPhotos||{}).find(name=>name.toLowerCase()===(concert.artist||'').toLowerCase());
  const photo=photoKey && settings.artistPhotos[photoKey];
  const countdown=showCountdown(concert,now);
  return <><ShowControlSheet title="Today’s the day" onClose={onClose}>
    {concerts.length>1 && <select aria-label="Today's show" value={String(concert.id)} onChange={e=>setChosenId(concerts.find(c=>String(c.id)===e.target.value)?.id||null)} style={{background:"#13131f",color:"#c4c2f0",border:"1px solid #2e2e50",borderRadius:8,padding:10,width:"100%",marginBottom:12}}>{concerts.map(c=><option key={c.id} value={String(c.id)}>{c.artist}{c.showTime?` · ${c.showTime}`:""}</option>)}</select>}
    {photo && <PhotoImg eager path={photo} pos={settings.artistPhotoPos?.[photoKey]} variant="detail" style={{width:'100%',height:130,borderRadius:10,marginBottom:14}} />}
    <h2 style={{fontFamily:"'Syne', sans-serif",fontSize:24,color:'#e2e0ff',marginBottom:4}}>{concert.artist}</h2>
    {concert.tour && <div style={{color:'#a78bfa',fontSize:12,marginBottom:6}}>{concert.tour}</div>}
    <div style={{color:'#9491b8',fontSize:13}}>{[concert.venue,concert.city].filter(Boolean).join(' · ')}</div>
    {countdown && <div style={{fontFamily:"'Syne', sans-serif",fontSize:24,color:'#a78bfa',margin:'16px 0 8px'}}>{countdown}</div>}
    <div style={{color:'#9491b8',fontSize:12,margin:'10px 0'}}>{getFriends(concert).length?'With '+getFriends(concert).join(', '):concert.solo?'Going solo':''}</div>
    {visibleShowTimeFields(concert,settings).map(([key,label])=>[label,concert[key]]).filter(([,time])=>time).map(([label,time])=><div key={label} style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid #25243a',fontSize:13,color:'#c4c2f0'}}><span>{label}</span><strong style={{color:'#a78bfa'}}>{time}</strong></div>)}
    <ShowPreparationChecklist key={concert.id} concert={concert} settings={settings} />
    <div style={{display:'flex',gap:8,marginTop:16}}><button onClick={()=>{onClose();onOpen(concert)}} style={{flex:1,minHeight:44,background:'#a78bfa',color:'#0c0c14',border:0,borderRadius:9,fontWeight:700}}>Open show</button>{!isOnline(concert) && concert.venue && <a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent([concert.venue,concert.city,concert.country].filter(Boolean).join(', '))} target="_blank" rel="noopener noreferrer" style={{flex:1,display:'grid',placeItems:'center',color:'#a78bfa',border:'1px solid #2e2e50',borderRadius:9,textDecoration:'none'}}>Directions ↗</a>}</div>
    {!!files.length && <button type="button" onClick={()=>setTicketView(files.length===1?0:'list')} style={{width:'100%',minHeight:44,marginTop:8,color:'#a78bfa',background:'none',border:'1px solid #2e2e50',borderRadius:9}}>Open {files.length===1?'ticket':'tickets'}</button>}
  </ShowControlSheet><TicketFileSheet files={files} view={ticketView} onChangeView={setTicketView} /></>
}

function ConcertTrackerContent({ concerts, settings, onSaveConcert, onDeleteConcert, onUpdateSetting, onUpdateSettings, onSignOut, userEmail, settingsLoaded = true, librarySync }) {
  const today = new Date()
  const todayDate = localDay(today)
  const isPastDate = (dateStr) => dateStr < todayDate

  // * There is no router. `view` is the current tab; the four "shows-like" tabs are
  // * grouped so switching away and back restores the last one via `showsTab`.
  const showsGroup = ['home', 'artists', 'songs', 'venues']
  const [view, setView] = useState(settings.defaultTab || 'stats')
  const [showsTab, setShowsTab] = useState(showsGroup.includes(settings.defaultTab) ? settings.defaultTab : 'home')
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [onboardingStep, setOnboardingStep] = useState(0)
  // * Settings arrive from cache or the DB, so wait for them to actually land
  // * before deciding — under defaults hasSeenOnboarding is false, which would
  // * flash the tour at a returning user. Assignment (not just set-true) so a
  // * late-arriving "already seen" still takes it back down.
  useEffect(() => {
    if (!settingsLoaded) return
    setShowOnboarding(!settings.hasSeenOnboarding)
  }, [settingsLoaded, settings.hasSeenOnboarding])
  const dismissOnboarding = () => { setShowOnboarding(false); onUpdateSetting('hasSeenOnboarding', true) }
  const [navLoading, setNavLoading] = useState(false)
  // * Every 50th show fires confetti. Tracked in a ref, not state, so the celebration
  // * doesn't repeat when the count dips below and back over the threshold (delete,
  // * re-add) within the same session.

  // * Everything on the Settings page is deferred until you press Save — except that
  // * picking a colour with no visible effect is a bad way to pick a colour. So the
  // * three appearance settings report an unsaved value up here and the shell renders
  // * that instead, without persisting anything. Cleared when Settings unmounts, which
  // * is why leaving the page still discards the change.
  const [themePreview, setThemePreview] = useState(null)
  const themed = themePreview ? { ...settings, ...themePreview } : settings

  // * The accent colour is published as a CSS custom property rather than threaded
  // * through props, because it's read from stylesheet rules as well as inline styles.
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', ACCENT_PRESETS[themed.accentColor]?.hex || ACCENT_PRESETS.violet.hex)
    document.documentElement.style.setProperty('--settracker-accent', ACCENT_PRESETS[themed.accentColor]?.hex || ACCENT_PRESETS.violet.hex)
  }, [themed.accentColor])
  // * Milestone confetti (1st/10th/25th/50th/100th show, first festival, first perfect
  // * rating): see hooks/useMilestones. Fires once per account on this device.
  useMilestones({ concerts, scope: userEmail || 'guest', ratingMax: settings.ratingSystem || 5, ready: settingsLoaded })
  // * Badges: derived from the shows (lib/badges); only "already celebrated" keys are stored.
  const badges = useBadges({ concerts, scope: userEmail || 'guest', ratingMax: settings.ratingSystem || 5, ready: settingsLoaded })
  // * Seasonal touches (tint, party hat, greetings, festival wristbands); see hooks/useSeasonal.
  useSeasonal({ concerts, birthday: settings.birthday, scope: userEmail || 'guest', ready: settingsLoaded })
  // * `selected` is the concert whose ConcertDetail is open, and doubles as the
  // * "is a detail page covering the list" flag. Holds the concert object, not an id,
  // * so it can go stale after a save — handleSave re-sets it with the new object.
  const [selected, setSelected] = useState(null)
  // * showAdd* are the answers collected by the add-flow chooser below; they become
  // * AddConcertForm's initial* props once the flow completes.
  const [showAdd, setShowAdd] = useState(null) // null | 'concert' | 'festival'
  const [showAddAttendance, setShowAddAttendance] = useState('in_person')
  const [showAddWishlist, setShowAddWishlist] = useState(false)
  const [showAddStatus, setShowAddStatus] = useState('past')
  const [discoveryDraft, setDiscoveryDraft] = useState(null)
  const openDiscoveryDraft = draft => {
    setAddFlowStep(null); setDiscoveryDraft(draft); setShowAdd(draft.type); setShowAddAttendance('in_person'); setShowAddWishlist(true); setShowAddStatus('wishlist')
  }
  // * Lifted out of StatsView so the sub-tab and chart group survive tab switches.
  const [statsTab, setStatsTab] = useState(settings.defaultStatsTab || 'summary')
  const [chartGroup, setChartGroup] = useState('activity')
  // --- Shows list search / filter / sort. All of it applies to `filtered` below,
  // --- and only to the Shows tab; the other views do their own filtering.
  const [search, setSearch] = useState('')
  const [filterYears, setFilterYears] = useState([])
  const [filterType, setFilterType] = useState('all')
  const [performerScope, setPerformerScope] = useState('all')
  const [showFilters, setShowFilters] = useState(false)
  const [showSort, setShowSort] = useState(false)
  useBackButton(() => {setShowFilters(false);setShowSort(false)}, showFilters || showSort)
  const [openFilterSection, setOpenFilterSection] = useState(null) // accordion: only one filter category open at a time
  const [filterFriend, setFilterFriend] = useState('all')
  const [filterStatus, setFilterStatus] = useState([]) // subset of 'want' | 'upcoming' | 'past'
  const [filterVenue, setFilterVenue] = useState('all')
  const [filterRating, setFilterRating] = useState(0)
  const [filterSolo, setFilterSolo] = useState(false)
  const [filterFavorite, setFilterFavorite] = useState(false)
  const [filterTags, setFilterTags] = useState([])
  const [filterGenre, setFilterGenre] = useState('all')
  const [filterSubgenre, setFilterSubgenre] = useState('all')
  const [filterCountry, setFilterCountry] = useState('all')
  const [filterHasPhoto, setFilterHasPhoto] = useState(false)
  const [sortOrder, setSortOrder] = useState(settings.defaultSort || 'newest')
  const [showYearDropdown, setShowYearDropdown] = useState(false)
  const [showPast, setShowPast] = useState(settings.defaultShowPast === 'open')
  const [showWishlist, setShowWishlist] = useState(settings.defaultShowWishlist === 'open')
  const [showUpcoming, setShowUpcoming] = useState(settings.defaultShowUpcoming !== 'closed')
  // * Opens the quick-choice menu before the form; the form reuses the same
  // * chooser in place when a user changes their selection.
  const [addFlowStep, setAddFlowStep] = useState(null) // null | 'type' (quick choices)
  // --- Cross-view navigation. With no router, jumping from one view into another's
  // --- detail page is a two-part handshake:
  // ---   pending*Select     — the target the destination view should open on mount.
  // ---                        The view calls onInitial*Consumed once it has, which
  // ---                        clears this so it can't re-trigger on the next render.
  // ---   *ReturnConcert /   — where to send the user when they press back, so a
  // ---   *ReturnArtist        detail page opened from elsewhere returns there
  // ---                        instead of dumping them on its own list.
  // ---   *DetailOpen        — whether that view currently has a detail page open,
  // ---                        reported upwards so the shell can hide its own header.
  const [venueDetailOpen, setVenueDetailOpen] = useState(false)
  const [pendingVenueSelect, setPendingVenueSelect] = useState(null)
  const [venueReturnConcert, setVenueReturnConcert] = useState(null)
  const [pendingArtistSelect, setPendingArtistSelect] = useState(null)
  // * Who was open on the Friends tab when a show was opened from it, so closing
  // * the show puts you back on that friend's page rather than the friends list.
  const [pendingFriendSelect, setPendingFriendSelect] = useState(null)
  const [artistReturnConcert, setArtistReturnConcert] = useState(null)
  const [pendingSongsSearch, setPendingSongsSearch] = useState(null)
  const [pendingSongSelect, setPendingSongSelect] = useState(null)
  const [songReturnArtist, setSongReturnArtist] = useState(null)
  const [artistDetailOpen, setArtistDetailOpen] = useState(false)
  const [songDetailOpen, setSongDetailOpen] = useState(false)
  const [compact, setCompact] = useState(!!settings.compactView)
  const [showDayNow,setShowDayNow]=useState(()=>new Date());
  const [showToday,setShowToday]=useState(false);
  useEffect(()=>{
    const refresh=()=>{const now=new Date();setShowDayNow(now);};
    const visibility=()=>{if(!document.hidden)refresh();};
    const interval=window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',visibility);
    return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',visibility)};
  },[]);
  const todaysShows=settings.notifyTodayShows === false ? [] : showsToday(concerts,showDayNow);
  const todaysBirthdays=birthdaysToday(settings,showDayNow);
  const ticketAccount = userEmail || 'guest';
  const ticketDay = localDay(showDayNow);
  const memoryKey = 'settracker:anniversary-collapsed:' + ticketAccount;
  const [collapsedMemoryDay, setCollapsedMemoryDay] = useState(() => {
    try { return localStorage.getItem(memoryKey) || ''; } catch { return ''; }
  });
  const anniversaryMemories = settings.notifyMemories === false ? [] : anniversaryShows(concerts, showDayNow);
  const memoriesCollapsed = collapsedMemoryDay === ticketDay;
  const collapseMemories = () => {
    setCollapsedMemoryDay(ticketDay);
    try { localStorage.setItem(memoryKey, ticketDay); } catch { /* session state remains available */ }
  };

  const onlineForLookups = librarySync?.online ?? true;
  useEffect(() => {
    if (!settingsLoaded || !onlineForLookups || navigator.onLine === false) return;
    let active = true;
    const check = async () => {
      for (const concert of showsDueForSchedule(concerts, showDayNow, settings)) {
        if (!active) return;
        await checkShowSchedule(scheduleRequest(concert,settings),true).catch(() => {});
      }
    };
    check();
    return () => { active = false; };
  }, [concerts,settings,settingsLoaded,ticketDay,onlineForLookups]);
  useEffect(() => {
    pruneExpiredTickets(ticketAccount, ticketDay, concerts).catch(() => {});
  }, [ticketAccount, ticketDay, concerts]);

  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const [spotifyPrompt, setSpotifyPrompt] = useState(null) // concert awaiting Spotify link prompt
  const [spotifyMatcherConcert, setSpotifyMatcherConcert] = useState(null) // open SpotifyMatcher for this concert

  // * Single-slot toast: a new message replaces the current one rather than queueing.
  // * `notify` is passed down to every view, which is why it's memoised — it lands in
  // * a lot of dependency arrays.
  const notify = useCallback((message, type = 'success', options = {}) => {
    const text = type === 'success' && !options.action && canPlay('celebrations') ? playful(message) : message
    setToast({ message: text, type, action: options.action || null })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), options.action ? 6000 : 2600)
  }, [])
  // * Other modules (celebrations, easter eggs) ask for a toast through the fun bus.
  useEffect(() => onFun('toast', ({ message, type }) => notify(message, type || 'success')), [notify])

  // * Delete with an Undo bar: the show is removed at once, and Undo saves it back
  // * exactly as it was (same id, photos paths untouched, since deleting a show never
  // * removes its files).
  const deleteWithUndo = useCallback(async id => {
    const removed = concerts.find(c => c.id === id)
    const result = await onDeleteConcert(id)
    if (!result?.error && removed) {
      buzz('delete')
      notify(UNDO_LINES.removed, 'success', { action: { label: 'Undo', onClick: async () => {
        const back = await onSaveConcert(removed)
        notify(back?.error ? 'Could not restore the show' : UNDO_LINES.undone, back?.error ? 'error' : 'success')
      } } })
      return { ...(result || {}), undoOffered: true }
    }
    return result
  }, [concerts, onDeleteConcert, onSaveConcert, notify])

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  useEffect(() => { if (showsGroup.includes(view)) setShowsTab(view); }, [view])
  useEffect(() => { setSortOrder(settings.defaultSort || 'newest'); }, [settings.defaultSort])
  useEffect(() => { setCompact(!!settings.compactView); }, [settings.compactView])

  const allFriends = [...new Set(concerts.flatMap(c => getFriends(c)))].sort()

  // * Opening a show unmounts the list, so the browser loses its scroll position and
  // * closing the show would drop the user back at the top. Capture it on the way in
  // * and restore it after the list has painted again.
  const savedScrollPos = useRef(0)
  // ! Must stay up here with the other hooks. It used to sit ~400 lines further down,
  // ! below `if (addFlowStep)` and `if (showAdd) return` — so opening the add flow
  // ! rendered four fewer hooks than the previous pass and React threw "Rendered
  // ! fewer hooks than expected", crashing into the error boundary.
  const currentSelected = concerts.find(concert => concert.id === selected?.id) || selected;
  const [previousSelected, isSelectedExiting] = useExitingValue(currentSelected);
  const displaySelected = currentSelected || previousSelected;
  const selectedExiting = !currentSelected && isSelectedExiting;
  const handleOpenConcert = (concert) => {
    savedScrollPos.current = document.getElementById('content-scroll')?.scrollTop || 0
    setSelected(concert)
  }
  useEffect(() => {
    if (!selected && savedScrollPos.current > 0) {
      requestAnimationFrame(() => {
        const el = document.getElementById('content-scroll')
        if (el) el.scrollTop = savedScrollPos.current
      })
    }
  }, [selected])

  const THEME_FILTER = { purple:'', blue:'hue-rotate(-50deg)', green:'hue-rotate(-145deg)', red:'hue-rotate(90deg)', orange:'hue-rotate(130deg)', mono:'grayscale(1)' };
  const themeFilter = THEME_FILTER[themed.colorTheme] ?? '';
  // Light mode reuses the same filter trick as color themes, rather than a
  // ground-up light palette: invert(1) + hue-rotate(180deg) flips dark<->light
  // while roughly preserving hue (the same technique "force dark mode" browser
  // extensions use in reverse). It's self-inverse, so combining it with a
  // color theme is just a matter of chaining the two filters.
  const LIGHT_FILTER = 'invert(1) hue-rotate(180deg)';
  const lightMode = !!themed.lightMode;
  const combinedFilter = [lightMode ? LIGHT_FILTER : '', themeFilter].filter(Boolean).join(' ');

  // Best-effort: if this concert's venue doesn't have map coordinates yet,
  // fetch them in the background (Nominatim, free, no key) and save. Never
  // blocks or fails the actual concert save.
  const maybeGeocodeVenue = (concert) => {
    if (!concert?.venue) return
    const venueInfo = settings.venueInfo || {}
    if (venueInfo[concert.venue]?.lat != null) return
    geocodeVenue(concert.venue, concert.city, concert.country).then(coords => {
      if (!coords) return
      const next = { ...(settings.venueInfo || {}) }
      next[concert.venue] = { ...(next[concert.venue] || {}), ...coords }
      onUpdateSetting('venueInfo', next)
    })
  }

  const handleSave = async (updated, options) => {
    updated = confirmWishDetails(concerts.find(concert => concert.id === updated.id), updated)
    setNavLoading(true)
    const result = await onSaveConcert(updated, options)
    setNavLoading(false)
    if (result?.error) notify('Could not save show', 'error')
    if (result?.error) return result
    setSelected(updated)
    maybeGeocodeVenue(updated)
    return result
  }

  const handleLinkSongSpotify = async (songName, artistName, spotifyData) => {
    const matching = concerts.filter(concert => {
      const inMain = concert.artist === artistName && getSongList(concert.setlist).some(s => getSongName(s) === songName)
      const inSupport = Object.entries(concert.supportSetlists || {}).some(
        ([a, sl]) => a === artistName && getSongList(sl).some(s => getSongName(s) === songName)
      )
      return inMain || inSupport
    })
    const patch = (sl) => mapSetlistSongs(sl,s =>
      getSongName(s) === songName ? { ...(typeof s === 'string' ? { name: s } : s), ...spotifyData, ...(s?.releaseDateManual ? {releaseDate:s.releaseDate,releaseDateManual:true} : {}) } : s
    )
    for (const concert of matching) {
      const updated = {
        ...concert,
        ...(concert.artist === artistName ? { setlist: patch(concert.setlist) } : {}),
        supportSetlists: Object.fromEntries(
          Object.entries(concert.supportSetlists || {}).map(([a, sl]) => [a, a === artistName ? patch(sl) : sl])
        ),
      }
      // Save directly — not via handleSave, which navigates to the concert and
      // shows a toast. That's right for the edit form, wrong here: this runs
      // from the Songs page and should leave the user exactly where they were.
      await onSaveConcert(updated)
    }
  }

  const updateSetting = (key, value) => {
    return onUpdateSetting(key, value)
  }

  const updateSettings = (next, options) => {
    return onUpdateSettings ? onUpdateSettings(next, options) : Promise.resolve()
  }

  const years = [...new Set(concerts.filter(c => c.date !== '9999-12-31').map(c => c.date.slice(0,4)))].sort().reverse()
  const allVenues = [...new Set(concerts.map(c => c.venue))].sort()
  const activeFriends = [...new Set(concerts.flatMap(c => getFriends(c)))].sort()
  const allCountries = [...new Set(concerts.map(c => (c.country || '').trim()).filter(Boolean))].sort()

  const activeFilterCount = [
    filterFriend !== 'all', filterVenue !== 'all',
    filterRating !== 0, filterSolo, filterGenre !== 'all', filterSubgenre !== 'all', filterCountry !== 'all', filterHasPhoto,
    filterType !== 'all', performerScope !== 'all', filterStatus.length > 0, filterFavorite, filterTags.length > 0
  ].filter(Boolean).length
  const resetFilters = () => { setFilterFriend('all'); setFilterVenue('all'); setFilterRating(0); setFilterSolo(false); setFilterGenre('all'); setFilterSubgenre('all'); setFilterCountry('all'); setFilterType('all'); setFilterHasPhoto(false); setFilterStatus([]); setFilterFavorite(false); setFilterTags([]); setPerformerScope('all'); }
  const resetSort = () => setSortOrder(settings.defaultSort || 'newest')

  // Shared with both the past/upcoming list and the wishlist, so picking "Online"
  // doesn't leave want-to-go entries visible just because they have no location set.
  const matchesType = c => {
    if (filterType === 'concerts' && c.type !== 'concert') return false
    if (filterType === 'festivals' && c.type !== 'festival') return false
    if (filterType === 'online' && !isOnline(c)) return false
    return true
  }
  const matchesYear = c => filterYears.length === 0 || filterYears.includes(c.date.slice(0,4))

  const matchingShows = concerts.filter(c => {
    if (!matchesYear(c)) return false
    if (!matchesType(c)) return false
    if (performerScope !== 'all') {
      const hasSupport = (c.support || []).some(act => getSupportRole(act) !== 'guest' && getSupportName(act));
      const hasGuests = featuredGuests(c).length > 0;
      if (!(performerScope === 'support' ? hasSupport : performerScope === 'guests' ? hasGuests : hasSupport || hasGuests)) return false;
    }
    if (filterFriend !== 'all' && !getFriends(c).includes(filterFriend)) return false
    if (filterVenue !== 'all' && c.venue !== filterVenue) return false
    if (filterRating !== 0 && (c.rating || 0) < filterRating) return false
    if (filterSolo && !(getFriends(c).length === 0 || c.solo)) return false
    if (filterFavorite && !c.favorite) return false
    if (filterTags.length > 0 && !filterTags.every(t => (c.tags || []).includes(t))) return false
    if (filterGenre !== 'all' && !getGenres(c).includes(filterGenre)) return false
    if (filterHasPhoto && !c.photo) return false
    if (filterSubgenre !== 'all' && c.subgenre !== filterSubgenre) return false
    if (filterCountry !== 'all' && (c.country || '').trim() !== filterCountry) return false
    if (search) {
      const q = search.toLowerCase()
      return (c.artist || '').toLowerCase().includes(q) ||
        (c.venue || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        (c.tour || '').toLowerCase().includes(q) ||
        getFriends(c).some(f => f.toLowerCase().includes(q)) ||
        (c.support || []).some(s => getSupportName(s).toLowerCase().includes(q)) ||
        (c.notes || '').toLowerCase().includes(q)
    }
    return true
  }).sort((a, b) => {
    if (sortOrder === 'oldest') return a.date.localeCompare(b.date)
    if (sortOrder === 'alpha') return (a.artist || '').localeCompare(b.artist || '')
    if (sortOrder === 'rating') return (b.rating || 0) - (a.rating || 0)
    if (sortOrder === 'price') return ticketTotal(b) - ticketTotal(a)
    return b.date.localeCompare(a.date)
  })

  const filtered = matchingShows.filter(c => !isWish(c))
  const wishlist = matchingShows.filter(isWish)
  const upcoming = filtered.filter(c => !isWish(c) && !isPastDate(c.date))
  const past = filtered.filter(c => !isWish(c) && isPastDate(c.date))
  const combinedShows = filterStatus.length === 0
    ? [...wishlist, ...upcoming, ...past]
    : [
        ...(filterStatus.includes('want') ? wishlist : []),
        ...(filterStatus.includes('upcoming') ? upcoming : []),
        ...(filterStatus.includes('past') ? past : []),
      ]
  const allPast = combinedShows.filter(c => !isWish(c) && isPastDate(c.date))
  const isSummaryHeader = view === 'stats' && statsTab === 'summary'
  const shellTitle = isSummaryHeader
    ? 'all the music'
    : view === 'home'
      ? 'Shows'
      : view === 'artists'
        ? 'Artists'
        : view === 'songs'
          ? 'Songs'
          : view === 'venues'
            ? 'Venues'
            : view === 'settings'
              ? 'Settings'
              : statsTab === 'friends'
                ? 'Friends'
                : statsTab === 'badges'
                  ? 'Badges'
                  : statsTab === 'review'
                    ? 'Year in review'
                    : 'Stats'
  const renderConcertList = (list, showPhoto, deletable = false) => {
    if (!settings.groupByYear) {
      return list.map(c => (
        <ConcertCard
          key={c.id}
          concert={c}
          onOpen={handleOpenConcert}
          compact={compact}
          showPhoto={showPhoto}
          showVenue={settings.showVenueOnCards !== false}
          showGenreTags={settings.showGenreTagsOnCards !== false}
          onDelete={deletable ? (concert => deleteWithUndo(concert.id)) : null}
        />
      ))
    }
    const groups = []
    list.forEach(c => {
      const key = (isWish(c) || !isPastDate(c.date)) ? '__upcoming__' : (c.date || '').slice(0, 4)
      const last = groups[groups.length - 1]
      if (!last || last.key !== key) {
        groups.push({
          key,
          label: key === '__upcoming__' ? 'Want to go & upcoming' : (key || 'Unknown'),
          items: [c],
        })
      } else {
        last.items.push(c)
      }
    })
    return groups.map(group => (
      <div key={group.key}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 4px 8px' }}>{group.label}</div>
        {group.items.map(c => (
          <ConcertCard
            key={c.id}
            concert={c}
            onOpen={handleOpenConcert}
            compact={compact}
            showPhoto={showPhoto}
            showVenue={settings.showVenueOnCards !== false}
            showGenreTags={settings.showGenreTagsOnCards !== false}
          />
        ))}
      </div>
    ))
  }
  const defaultSortId = settings.defaultSort || 'newest'

  const TabBtn = ({ id, icon, label }) => (
    <button onClick={() => { if (id === 'stats' && view === 'stats' && statsTab === 'charts') { setStatsTab('summary'); } else { setView(id); } }} style={{
      flex: 1, background: 'none', border: 'none', cursor: 'pointer',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
      padding: '8px 0', color: view === id ? '#a78bfa' : '#5a5880',
    }}>
      <span style={{ fontSize: 18, lineHeight: 1 }}>{icon}</span>
      <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: '0.05em', fontWeight: view === id ? 700 : 400 }}>{label}</span>
      {view === id && <div style={{ width: 16, height: 2, borderRadius: 1, background: '#a78bfa', marginTop: 1 }} />}
    </button>
  )

  const FilterPill = ({ active, onClick, children, activeColor = '#a78bfa' }) => (
    <button onClick={onClick} style={{
      padding: '5px 13px', borderRadius: 99, fontSize: 12, cursor: 'pointer', flexShrink: 0,
      background: active ? activeColor : '#13131f',
      color: active ? '#0c0c14' : '#6b6a8f',
      border: `1px solid ${active ? activeColor : '#1e3028'}`,
      fontWeight: active ? 700 : 400, fontFamily: "'DM Mono', monospace"
    }}>{children}</button>
  )

  // --app-height is set only by guest mode, which has a banner above the app.
  const appShell = { height: 'var(--app-height, 100dvh)', display: 'flex', flexDirection: 'column', background: '#0c0c14', maxWidth: 480, margin: '0 auto', fontFamily: "'DM Sans', sans-serif", filter: combinedFilter || undefined, overflow: 'hidden' }
  useEffect(() => {
    document.documentElement.style.setProperty('--settracker-display-filter', combinedFilter || 'none')
    const id = 'theme-img-counter'
    let el = document.getElementById(id)
    if (!el) { el = document.createElement('style'); el.id = id; document.head.appendChild(el) }
    const inverse = {
      'hue-rotate(-50deg)': 'hue-rotate(50deg)',
      'hue-rotate(-145deg)': 'hue-rotate(145deg)',
      'hue-rotate(90deg)': 'hue-rotate(-90deg)',
      'hue-rotate(130deg)': 'hue-rotate(-130deg)',
      'grayscale(1)': 'grayscale(1) invert(1) grayscale(1) invert(1)',
    }
    // Cancel the parent filter chain for images/map-tiles: reverse order,
    // each step inverted. LIGHT_FILTER is self-inverse so it's the same token.
    const themeInv = inverse[themeFilter] || ''
    const imgFilter = [themeInv, lightMode ? LIGHT_FILTER : ''].filter(Boolean).join(' ')
    const rules = []
    if (imgFilter) {
      rules.push(`[data-theme-shell] img, [data-theme-shell] [data-ticket-preview], [data-theme-shell] [data-show-receipt] { filter: ${imgFilter} !important; }`)
      // Leaflet's own UI chrome (attribution strip, zoom buttons) isn't an
      // <img>, but reads just as wrong once the whole page is hue-rotated —
      // exclude it from the theme filter too so it stays legible.
      rules.push(`[data-theme-shell] .leaflet-control-attribution, [data-theme-shell] .leaflet-control-zoom { filter: ${imgFilter} !important; }`)
    }
    // The default Leaflet attribution bar is a small dark strip that clashes
    // with the light basemap — restyle it to sit quietly in the corner.
    rules.push(`.leaflet-control-attribution { background: rgba(255,255,255,0.75) !important; color: #555 !important; font-size: 9px !important; padding: 1px 4px !important; }`)
    rules.push(`.leaflet-control-attribution a { color: #555 !important; }`)
    el.textContent = rules.join('\n')
    return () => { const e = document.getElementById(id); if (e) e.textContent = '' }
  }, [themeFilter, lightMode])

  const visibleStatGroups = CHART_GROUP_IDS.filter(g => !(settings.hiddenChartGroups||[]).includes(g.id))

  const isShowsActive = showsGroup.includes(view)

  const navBtn = (id, icon, label, active, onClick) => (
    <button key={id} aria-current={active ? 'page' : undefined} onClick={onClick} style={{
      flex: 1, background: 'none', border: 'none', cursor: 'pointer',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
      minHeight: 44, minWidth: 0, padding: '8px 2px', color: active ? 'var(--accent-strong)' : '#aaa8c7',
    }}>
      <span style={{ fontSize: 18, lineHeight: 1 }}>{icon}</span>
      <span style={{ fontSize: '0.6875rem', fontFamily: "'DM Mono', monospace", overflowWrap: 'anywhere', maxWidth: '100%', fontWeight: active ? 700 : 400 }}>{label}</span>
      {active && <div style={{ width: 16, height: 2, borderRadius: 1, background: 'var(--accent)', marginTop: 1 }} />}
    </button>
  )

  const ICON_SHOWS = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5z"/><path d="M9 7v10" strokeDasharray="2.5 2.5"/></svg>
  const ICON_ARTISTS = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>
  const ICON_SONGS = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
  const ICON_VENUES = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>
  const ICON_FRIENDS = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>

  const BottomNav = () => (
    <nav aria-label="Main navigation" data-bottom-nav="" style={{ flexShrink: 0, background: '#0c0c14', borderTop: '1px solid #0d1a14', display: 'flex', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {navBtn('shows', ICON_SHOWS, 'Shows', view === 'home', () => setView('home'))}
      {navBtn('artists', ICON_ARTISTS, 'Artists', view === 'artists', () => setView('artists'))}
      {navBtn('songs', ICON_SONGS, 'Songs', view === 'songs', () => setView('songs'))}
      {navBtn('venues', ICON_VENUES, 'Venues', view === 'venues', () => setView('venues'))}
      {navBtn('friends', ICON_FRIENDS, 'Friends', view === 'stats' && statsTab === 'friends', () => { setView('stats'); setStatsTab('friends'); })}
    </nav>
  )

  if (addFlowStep) return (
    <div data-theme-shell="" style={appShell}>
      <div id="content-scroll" style={{ flex: 1, overflowY: 'auto', padding: '20px 20px 40px' }}>
        <button type="button" aria-label={addFlowStep === 'discover' ? 'Back to add a show' : 'Back to shows'} onClick={() => setAddFlowStep(addFlowStep === 'discover' ? 'type' : null)} style={{ background: 'none', border: 'none', color: '#a78bfa', fontSize: 22, cursor: 'pointer', padding: '0 0 18px' }}>←</button>
        {addFlowStep === 'discover' ? <>
          <UpcomingDiscovery concerts={concerts} onChoose={openDiscoveryDraft} initialCountry={settings.defaultCountry || 'NL'} defaultOpen />
        </> : <QuickShowChoices onDiscover={()=>setAddFlowStep('discover')} onChoose={({ type, attendanceMode, status }) => {
          setShowAdd(type);
          setShowAddAttendance(attendanceMode);
          setShowAddWishlist(status === 'wishlist');
          setShowAddStatus(status);
          setAddFlowStep(null);
        }} />}
      </div>
    </div>
  )
  if (showAdd) return (
    <div data-theme-shell="" style={appShell}>
      <div id="content-scroll" style={{ flex: 1, overflowY: 'auto' }}>
        <AddConcertForm
          onSave={async draft => {
            const c = {...draft,
              ...(!draft.wishlist && draft.date >= localDay() ? {bookedAt:draft.bookedAt||new Date().toISOString()} : {}),
              ...(draft.setlist?.length ? {setlist:reuseSpotifyLinks(draft.setlist,draft.artist,concerts)} : {}),
            };
            const result = await onSaveConcert(c, {notify:true});
            notify(result?.error ? 'Could not save show' : 'Show saved', result?.error ? 'error' : 'success');
            if (result?.error) return;
            setShowAdd(null); setDiscoveryDraft(null); savedScrollPos.current = 0; setSelected(c);
            maybeGeocodeVenue(c);
            if (settings.spotifyAccessToken && getSongList(c.setlist).length > 0) {
              setSpotifyPrompt(c);
            }
          }}
          onClose={() => { setShowAdd(null); setDiscoveryDraft(null) }}
          initialDraft={discoveryDraft}
          initialType={showAdd}
          initialAttendanceMode={showAddAttendance}
          initialWishlist={showAddWishlist}
          initialStatus={showAddStatus}
          photosEnabled={!!userEmail && userEmail !== 'guest'}
          settings={settings}
          onUpdateSetting={onUpdateSetting}
          friends={allFriends}
          concerts={concerts}
          allArtists={[...new Set([
            ...concerts.map(c => c.artist),
            ...concerts.flatMap(c => (c.support || []).map(s => getSupportName(s))),
            ...concerts.flatMap(c => (c.acts || []).map(a => a.name || '').filter(Boolean)),
          ])].filter(Boolean).sort()}
          recentFriends={[...new Set(
            [...concerts]
              .filter(c => isPastDate(c.date) && getFriends(c).length > 0)
              .sort((a, b) => b.date.localeCompare(a.date))
              .flatMap(c => getFriends(c))
          )].slice(0, 3)}
        />
      </div>
      <ToastHost toast={toast} onDismiss={() => setToast(null)} />
      <BottomNav />
    </div>
  )

  const dayControls = <DayNotifications todayShows={todaysShows} memories={memoriesCollapsed ? anniversaryMemories : []} birthdays={todaysBirthdays}
    settings={settings} ticketAccount={ticketAccount} now={showDayNow} showToday={showToday} setShowToday={setShowToday}
    onOpen={handleOpenConcert} onArtist={artist => { setSelected(null); setShowToday(false); setView('artists'); setPendingArtistSelect(artist); }} />;

  if (displaySelected) return (
    <div data-theme-shell="" style={appShell}>
      <div id="content-scroll" style={{ flex: 1, overflowY: 'auto' }}>
        <div className={selectedExiting ? "slide-out-detail" : "slide-in-detail"} key={displaySelected.id}>
        <ConcertDetail concert={displaySelected} concerts={concerts} onClose={() => setSelected(null)} onSave={handleSave} settings={settings} onUpdateSetting={onUpdateSetting} onUpdateSettings={onUpdateSettings} friends={allFriends} onDelete={deleteWithUndo} onNotify={notify} photosEnabled={!!userEmail} ticketAccount={ticketAccount} performerScope={performerScope} onOpenOther={c => setSelected(c)} onNavigate={({ view: v, artist: a, venue: ve, friendNames }) => { if (v === 'venues' && ve) setVenueReturnConcert(selected); if (v === 'artists' && a) setArtistReturnConcert(selected); setSelected(null); if (v === 'friends') { setPendingFriendSelect(friendNames?.length === 1 ? {name:friendNames[0]} : {names:friendNames||[]}); setView('stats'); setStatsTab('friends'); } else { setView(v); if (v === 'venues' && ve) setPendingVenueSelect(ve); if (v === 'artists' && a) setPendingArtistSelect(a); } }} allArtists={[...new Set([
          ...concerts.map(c => c.artist),
          ...concerts.flatMap(c => (c.support || []).map(s => getSupportName(s))),
          ...concerts.flatMap(c => (c.acts || []).map(a => a.name || '').filter(Boolean)),
        ])].filter(Boolean).sort()} />
        </div>
      </div>
      {dayControls}
      <ToastHost toast={toast} onDismiss={() => setToast(null)} />
      <BottomNav />
    </div>
  )

  return (
    <div data-theme-shell="" style={appShell}>

      {dayControls}

      {/* Header */}
      {!((view === 'venues' && venueDetailOpen) || (view === 'artists' && artistDetailOpen) || (view === 'songs' && songDetailOpen)) && (
      <div style={{ flexShrink: 0, padding: '36px 16px 0', background: '#0c0c14', borderBottom: '1px solid #0d1a14' }}>
        <div style={{ marginBottom: 16, textAlign: 'center', display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) 44px', alignItems: 'center', columnGap: 4 }}>
          <h1 data-fun-logo="" style={{ gridColumn: 2, gridRow: 1, fontFamily: "'Syne', sans-serif", fontSize: '1.625rem', fontWeight: 800, color: '#e2e0ff', lineHeight: 1.1, overflowWrap: 'anywhere' }}>{shellTitle}</h1>
          <button onClick={() => { setView('stats'); setStatsTab('summary'); }} aria-label="Stats" aria-current={view === 'stats' && statsTab === 'summary' ? 'page' : undefined} style={{ gridColumn: 1, gridRow: 1, minHeight: 44, background: 'none', border: 'none', color: view === 'stats' && statsTab === 'summary' ? '#a78bfa' : 'var(--text-muted)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="2" y="15" width="3.5" height="6" rx="1" fill="currentColor"/><rect x="8" y="9" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="14" y="12" width="3.5" height="9" rx="1" fill="currentColor"/><rect x="20" y="5" width="3.5" height="16" rx="1" fill="currentColor"/><path d="M3.75 11L9.75 6L15.75 9.5L21.75 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/><circle cx="3.75" cy="11" r="2" fill="currentColor"/><circle cx="9.75" cy="6" r="2" fill="currentColor"/><circle cx="15.75" cy="9.5" r="2" fill="currentColor"/><circle cx="21.75" cy="2.5" r="2" fill="currentColor"/></svg>
          </button>
          <button onClick={() => setView('settings')} aria-label="Settings" aria-current={view === 'settings' ? 'page' : undefined} style={{ gridColumn: 3, gridRow: 1, minWidth: 44, minHeight: 44, background: 'none', border: 'none', color: view === 'settings' ? '#a78bfa' : 'var(--text-muted)', fontSize: 20, cursor: 'pointer', padding: '6px 4px', lineHeight: 1, letterSpacing: '1px' }}>⋯</button>
          {isSummaryHeader && (
            <div style={{ gridColumn: '1 / -1', fontSize: '0.6875rem', color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 3 }}>
            {allPast.filter(c => c.type !== 'festival').length} concerts · {allPast.filter(c => c.type === 'festival').length} festivals · {combinedShows.filter(c => !isWish(c) && !isPastDate(c.date)).length} upcoming
            </div>
          )}
          {isSummaryHeader && <button type="button" onClick={() => setAddFlowStep('type')} style={{ gridColumn: '1 / -1', justifySelf: 'center', minHeight: 44, padding: '6px 15px', marginTop: 8, borderRadius: 9, border: 0, background: 'var(--accent-strong)', color: '#0c0c14', cursor: 'pointer', fontWeight: 700 }}>Add show</button>}
        </div>

      </div>
      )}

      {/* Content */}
      <div id="content-scroll" style={{ flex: 1, overflowY: view === 'stats' && (statsTab === 'charts' || statsTab === 'summary') ? 'hidden' : 'auto', overflowX: 'hidden', padding: view === 'stats' && (statsTab === 'charts' || statsTab === 'summary') ? '0' : '0 16px', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div key={view} className="tab-fade-in" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {view === 'home' && (
          <>
            {concerts.length === 0 && (
              <div style={{ padding: '0 16px' }}>
                <EmptyState icon="🎫" title="No shows yet" detail="Start with a quick concert entry, then fill in setlists, merch, and notes when you feel like it." actionLabel="Add show" onAction={() => setAddFlowStep('type')} />
              </div>
            )}
        {view === 'home' && concerts.length > 0 && (() => {
          const pastAll = combinedShows.filter(c => !isWish(c) && isPast(c.date));
          const distinctArtists = new Set(pastAll.map(c => c.artist).filter(Boolean)).size;
          const distinctVenues = new Set(pastAll.map(c => c.venue).filter(Boolean)).size;
          const distinctCountries = new Set(pastAll.map(c => c.country).filter(Boolean)).size;
          const anniversaries = memoriesCollapsed || settings.notifyMemories === false ? [] : anniversaryShows(pastAll, showDayNow);
          return (
            <div style={{ padding: '14px 16px 0' }}>
              {anniversaries.map(c => {
                const years = showDayNow.getFullYear() - parseInt(c.date.slice(0, 4));
                return (
                  <button key={c.id} onClick={() => { collapseMemories(); handleOpenConcert(c); }} style={{ width: '100%', textAlign: 'left', background: 'linear-gradient(135deg, #1a1430, #2a1a40)', border: '1px solid #3a2a5c', borderRadius: 12, padding: '12px 14px', marginBottom: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ fontSize: 24 }}>✨</div>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--accent)', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase' }}>On this day, {years} year{years !== 1 ? 's' : ''} ago</div>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 14, marginTop: 2, color: '#e2e0ff' }}>{c.artist} at {c.venue}</div>
                    </div>
                  </button>
                );
              })}
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ fontFamily: "'Syne', sans-serif", fontSize: 34, fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}><CountUp value={pastAll.length} id="shows-total" /></span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>shows attended</span>
                </div>
                {pastAll.some(c => c.photo) && (
                  <button onClick={() => setView('photos')} aria-label="Memories" title="Memories" style={{ background: 'none', border: 'none', padding: 4, color: 'var(--accent)', cursor: 'pointer', lineHeight: 1, display: 'flex' }}>
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                  </button>
                )}
              </div>
              {(distinctArtists > 0 || distinctVenues > 0 || distinctCountries > 0) && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginTop: 4 }}>
                  across {distinctArtists} artist{distinctArtists !== 1 ? 's' : ''}, {distinctVenues} venue{distinctVenues !== 1 ? 's' : ''}{distinctCountries > 0 ? `, ${distinctCountries} countr${distinctCountries !== 1 ? 'ies' : 'y'}` : ''}
                </div>
              )}
            </div>
          );
        })()}

        {/* Type pills + compact/calendar/add */}
        {view === 'home' && (
          <div style={{ display: 'flex', gap: 6, padding: '10px 16px 0', alignItems: 'center' }}>
            <div style={{position:'relative',flexShrink:0,display:'inline-flex',alignItems:'center'}}>
              <select aria-label="Show type" value={filterType} onChange={e=>setFilterType(e.target.value)} style={{appearance:'none',WebkitAppearance:'none',background:filterType==='all'?'none':'#1a1a30',border:'1px solid '+(filterType==='all'?'#1f1f35':'#a78bfa'),borderRadius:99,padding:'5px 27px 5px 11px',color:filterType==='all'?'#6b6a8f':'#a78bfa',fontFamily:"'DM Mono', monospace",fontSize:12,fontWeight:filterType==='all'?400:700,cursor:'pointer'}}><option style={{background:'#13131f',color:'#c4c2f0'}} value="all">All</option><option style={{background:'#13131f',color:'#c4c2f0'}} value="concerts">Shows</option><option style={{background:'#13131f',color:'#c4c2f0'}} value="festivals">Festivals</option><option style={{background:'#13131f',color:'#c4c2f0'}} value="online">Online</option></select>
              <span aria-hidden="true" style={{position:'absolute',right:11,pointerEvents:'none',color:filterType==='all'?'#6b6a8f':'#a78bfa',fontSize:11}}>▾</span>
            </div>
            <div style={{ flex: 1 }} />
            <button onClick={() => setCompact(c => !c)} style={{ background: compact ? '#1a1a30' : 'none', border: `1px solid ${compact ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: compact ? '#a78bfa' : '#6b6a8f', fontSize: 13, flexShrink: 0, lineHeight: 1 }} title={compact ? 'Switch to expanded view' : 'Switch to compact view'}>
              {compact ? '▤' : '☰'}
            </button>
            <button onClick={() => { setAddFlowStep('type'); }} aria-label="Add a show" style={{ background: 'none', border: '1px solid #1f1f35', borderRadius: 99, width: 26, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#a78bfa', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>+</button>
          </div>
        )}

        {/* Search + sort + filters */}
        {view === 'home' && (
          <div style={{ padding: '8px 16px 10px', display: 'flex', gap: 8, alignItems: 'center' }}>
            <input aria-label="Search shows..."
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search shows..."
              style={{ flex: 1, minWidth: 0, background: '#0c0c14', border: '1px solid #1f1f35', borderRadius: 8, color: '#c4c2f0', padding: '7px 11px', fontFamily: "'DM Sans', sans-serif", fontSize: 13, boxSizing: 'border-box' }}
            />
            <button onClick={() => { setShowSort(s => !s); setShowFilters(false) }} style={{ background: showSort || sortOrder !== defaultSortId ? '#1a1a30' : 'none', border: `1px solid ${showSort || sortOrder !== defaultSortId ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: sortOrder !== defaultSortId ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: sortOrder !== defaultSortId ? 700 : 400, flexShrink: 0 }}>
              Sort{sortOrder !== defaultSortId ? ` ↕` : ''}
            </button>
            <button onClick={() => { setShowFilters(f => !f); setShowSort(false) }} style={{ background: showFilters || activeFilterCount > 0 ? '#1a1a30' : 'none', border: `1px solid ${showFilters || activeFilterCount > 0 ? '#a78bfa' : '#1f1f35'}`, borderRadius: 99, padding: '5px 11px', cursor: 'pointer', color: activeFilterCount > 0 ? '#a78bfa' : '#6b6a8f', fontSize: 12, fontFamily: "'DM Mono', monospace", fontWeight: activeFilterCount > 0 ? 700 : 400, flexShrink: 0 }}>
              {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
            </button>
          </div>
        )}

        {view === 'home' && showSort && (
          <ShowControlSheet title="Sort shows" onClose={()=>setShowSort(false)}>
            {sortOrder !== defaultSortId && <button onClick={resetSort} style={{ marginBottom: 10, background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: "'DM Mono', monospace", padding: 0 }}>↩ back to default</button>}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {[{id:'newest',label:'Newest'},{id:'oldest',label:'Oldest'},{id:'alpha',label:'A→Z'},{id:'price',label:'Price ↓'},{id:'rating',label:'Rating ↓'}].map(s => (
                <button key={s.id} onClick={() => setSortOrder(s.id)} aria-pressed={sortOrder===s.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',width:'100%',minHeight:52,padding:'10px 0',background:'none',border:0,borderBottom:'1px solid #25243a',color:'#c4c2f0',fontSize:14,textAlign:'left'}}>{s.label}<span style={{color:'#a78bfa'}}>{sortOrder===s.id?'✓':''}</span></button>
              ))}
            </div>
          </ShowControlSheet>
        )}

        {view === 'home' && showFilters && (
          <ShowControlSheet title="Filter shows" onClose={()=>setShowFilters(false)}>
            <button onClick={() => { resetFilters(); setFilterYears([]); }} style={{background:'none',border:0,color:'#a78bfa',minHeight:44}}>Reset filters</button>
            {(() => {
              const rowStyle={display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,minHeight:52,borderBottom:'1px solid #25243a',fontSize:13,color:'#c4c2f0'};
              const selectStyle={background:'#13131f',color:'#a78bfa',border:0,minHeight:44,maxWidth:'60%',fontSize:16,textAlign:'right'};
              const select=(label,value,change,choices)=><label key={label} style={rowStyle}>{label}<select aria-label={label} value={value} onChange={e=>change(e.target.value)} style={selectStyle}>{choices.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>;
              const toggle=(label,checked,change)=><label key={label} style={rowStyle}>{label}<input type="checkbox" checked={checked} onChange={e=>change(e.target.checked)} style={{width:20,height:20,accentColor:'#a78bfa'}} /></label>;
              return <>
                {select('Year',filterYears.length===1?filterYears[0]:filterYears.length?'multiple':'all',v=>setFilterYears(v==='all'?[]:v==='multiple'?filterYears:[v]),[['all','All years'],...(filterYears.length>1?[['multiple',filterYears.join(', ')]]:[]),...years.map(y=>[y,y])])}
                {select('Rating',filterRating,v=>setFilterRating(Number(v)),[[0,'Any rating'],...Array.from({length:settings.ratingSystem||5},(_,i)=>[i+1,(i+1)+' stars'])])}
                {allCountries.length>1&&select('Country',filterCountry,setFilterCountry,[['all','Anywhere'],...allCountries.map(c=>[c,c])])}
                {(settings.genres||[]).length>0&&select('Genre',filterGenre,setFilterGenre,[['all','Any genre'],...settings.genres.map(g=>[g,g])])}
                {(settings.subgenres||[]).length>0&&select('Subgenre',filterSubgenre,setFilterSubgenre,[['all','Any subgenre'],...settings.subgenres.map(g=>[g,g])])}
                {select('Performers',performerScope,setPerformerScope,[['all','All shows'],['support','With support acts'],['guests','With guests'],['support-guests','With either']])}
                {toggle('Favourites only',filterFavorite,setFilterFavorite)}
                {toggle('Solo only',filterSolo,setFilterSolo)}
                {toggle('Only with photos',filterHasPhoto,setFilterHasPhoto)}
                {(settings.showTags||['Cried']).map(t=>toggle(t,filterTags.includes(t),v=>setFilterTags(old=>v?[...new Set([...old,t])]:old.filter(x=>x!==t))))}
              </>;
            })()}
          </ShowControlSheet>
        )}

            {/* * The scroll container already insets everything by 16px, but the header,
                * type pills and search row each add another 16 on top of that. Anything
                * below has to match or the cards hang 16px wider than the search box
                * they sit under — which is exactly how Artists is laid out. */}
            <div style={{ padding: '0 16px' }}>
            {concerts.length > 0 && combinedShows.length === 0 && (
              <EmptyState icon="🔍" title="No matches" detail="Nothing fits the current search and filters." actionLabel="Clear filters" onAction={() => { setSearch(''); setFilterYears([]); setFilterType('all'); resetFilters(); resetSort(); }} />
            )}
            {combinedShows.length > 0 && (
              <div style={{ marginTop: 2 }}>
                {(filterStatus.length === 0 || filterStatus.includes('want')) && wishlist.length > 0 && (
                  <div style={{ marginBottom: 6 }}>
                    <button onClick={() => setShowWishlist(w => !w)} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: showWishlist ? '4px 4px 10px' : '4px 4px 2px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, color: '#34d399', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.1em' }}>Want to go</span>
                        <span style={{ fontSize: 10, color: '#2e4a3a', fontFamily: "'DM Mono', monospace", background: '#0a1a12', border: '1px solid #2a4a3a', borderRadius: 99, padding: '1px 7px' }}>{wishlist.length}</span>
                      </div>
                      <span style={{ fontSize: 11, color: '#34d399', transform: showWishlist ? 'rotate(180deg)' : 'none', display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
                    </button>
                    {showWishlist && <><WishlistCheckAll concerts={concerts} />{renderConcertList(wishlist, false, true)}</>}
                  </div>
                )}
                {(filterStatus.length === 0 || filterStatus.includes('upcoming')) && upcoming.length > 0 && (
                  <div style={{ marginBottom: 6 }}>
                    <button onClick={() => setShowUpcoming(u => !u)} style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: showUpcoming ? '4px 4px 10px' : '4px 4px 2px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, color: '#818cf8', fontFamily: "'DM Mono', monospace", textTransform: 'uppercase', letterSpacing: '0.1em' }}>Upcoming</span>
                        <span style={{ fontSize: 10, color: '#4a4a8f', fontFamily: "'DM Mono', monospace", background: '#12122a', border: '1px solid #2e2e5a', borderRadius: 99, padding: '1px 7px' }}>{upcoming.length}</span>
                      </div>
                      <span style={{ fontSize: 11, color: '#818cf8', transform: showUpcoming ? 'rotate(180deg)' : 'none', display: 'inline-block', transition: 'transform 0.2s' }}>▾</span>
                    </button>
                    {showUpcoming && renderConcertList(upcoming, settings.showListPhotos !== false)}
                  </div>
                )}
                {(filterStatus.length === 0 || filterStatus.includes('past')) && past.length > 0 && (
                  <div className="stagger-list">{renderConcertList(past, settings.showListPhotos !== false)}</div>
                )}
              </div>
            )}
            </div>
          </>
        )}
        {view === 'stats' && <StatsView concerts={concerts} settings={settings} onNavigate={({ view: v, filterType: ft }) => { setView(v); if (ft !== undefined) setFilterType(ft); }} onUpdateSetting={updateSetting} onSaveConcert={handleSave} onSaveConcertQuiet={onSaveConcert} statsTab={statsTab} setStatsTab={setStatsTab} chartGroup={chartGroup} setChartGroup={setChartGroup} onOpen={handleOpenConcert} onNotify={notify} initialSelectedFriend={pendingFriendSelect} onInitialFriendConsumed={() => setPendingFriendSelect(null)} onRememberFriend={(name, tab) => setPendingFriendSelect(name ? { name, tab } : null)} hideTabs fillHeight={statsTab === 'charts' || statsTab === 'summary'} badges={badges} />}
        {view === 'songs' && <SongsView concerts={concerts} onOpen={handleOpenConcert} settings={settings} saveSettings={onUpdateSettings} onLinkSong={handleLinkSongSpotify} onDetailChange={setSongDetailOpen} initialSearch={pendingSongsSearch} onInitialSearchConsumed={() => setPendingSongsSearch(null)} initialSongSelect={pendingSongSelect} onInitialSongSelectConsumed={() => setPendingSongSelect(null)} onBackToOrigin={songReturnArtist ? () => { setView('artists'); setPendingArtistSelect(songReturnArtist); setSongReturnArtist(null); } : null} />}
        {view === 'artists' && <ArtistsView concerts={concerts} onOpen={handleOpenConcert} settings={settings} onUpdateSetting={updateSetting} onUpdateSettings={onUpdateSettings} onSaveConcert={handleSave} onDetailChange={setArtistDetailOpen} initialSelectedArtist={pendingArtistSelect} onInitialArtistConsumed={() => setPendingArtistSelect(null)} onBackToOrigin={artistReturnConcert ? () => { setSelected(artistReturnConcert); setArtistReturnConcert(null); } : null} onNotify={notify} onNavigate={({ view: v, search: s, songSelect: ss, fromArtist: fa }) => { if (v === 'friends') { setView('stats'); setStatsTab('friends'); } else { setView(v); if (v === 'songs' && s) setPendingSongsSearch(s); if (v === 'songs' && ss) { setPendingSongSelect(ss); setSongReturnArtist(fa); } } }} />}
        {view === 'venues' && <VenuesView concerts={concerts} onDiscover={openDiscoveryDraft} onOpen={handleOpenConcert} settings={settings} onUpdateSetting={updateSetting} onDetailChange={setVenueDetailOpen} initialSelectedVenue={pendingVenueSelect} onInitialVenueConsumed={() => setPendingVenueSelect(null)} onBackToOrigin={venueReturnConcert ? () => { setSelected(venueReturnConcert); setVenueReturnConcert(null); } : null} onNavigate={({ view: v }) => { if (v === 'friends') { setView('stats'); setStatsTab('friends'); } else setView(v); }} />}
        {view === 'settings' && <SettingsView settings={settings} onUpdate={updateSetting} onUpdateAll={onUpdateSettings ? updateSettings : null} concerts={concerts} onSaveConcert={onSaveConcert} onSaveConcertQuiet={onSaveConcert} onDeleteConcert={onDeleteConcert} onSignOut={onSignOut} userEmail={userEmail} librarySync={librarySync} onNotify={notify} onThemePreview={setThemePreview} badges={badges} onOpenBadges={() => { setView('stats'); setStatsTab('badges'); }} onOpenReview={() => { setView('stats'); setStatsTab('review'); }} />}
        {view === 'photos' && <PhotoWallView concerts={concerts} onOpen={handleOpenConcert} onBack={() => setView(settings.defaultTab || 'stats')} />}
        </div>
      </div>

      <ToastHost toast={toast} onDismiss={() => setToast(null)} />
      {navLoading && <div className="nav-loading-bar" />}
      {showOnboarding && <OnboardingTour step={onboardingStep} setStep={setOnboardingStep} onDismiss={dismissOnboarding} />}
      <BottomNav />

      {/* Spotify link prompt after adding a concert with songs */}
      {spotifyPrompt && !spotifyMatcherConcert && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 900 }}>
          <div style={{ background: '#13131f', border: '1px solid #2a2850', borderRadius: '16px 16px 0 0', padding: '24px 18px 36px', width: '100%', maxWidth: 480 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: '#e2e0ff', marginBottom: 6 }}>
              Link songs to Spotify?
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace", marginBottom: 22 }}>
              {spotifyPrompt.artist} · {getSongList(spotifyPrompt.setlist).length} song{getSongList(spotifyPrompt.setlist).length !== 1 ? 's' : ''} added. Want to link them to Spotify now?
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setSpotifyMatcherConcert(spotifyPrompt)}
                style={{ flex: 1, padding: 12, borderRadius: 9, background: '#1DB954', border: 'none', color: '#000', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: "'DM Sans', sans-serif" }}>
                Link now
              </button>
              <button onClick={() => setSpotifyPrompt(null)}
                style={{ padding: '12px 18px', borderRadius: 9, background: 'none', border: '1px solid #2a2850', color: 'var(--text-muted)', fontSize: 12, cursor: 'pointer', fontFamily: "'DM Mono', monospace" }}>
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SpotifyMatcher opened from the add-concert prompt */}
      {spotifyMatcherConcert && (
        <SpotifyMatcher
          artist={spotifyMatcherConcert.artist}
          songs={normalizeSetlistRows(spotifyMatcherConcert.setlist)}
          concerts={concerts}
          settings={settings}
          saveSettings={onUpdateSettings || (() => {})}
          onSave={async updatedSongs => {
            const updated = { ...spotifyMatcherConcert, setlist: updatedSongs }
            await onSaveConcert(updated)
            setSelected(prev => prev?.id === updated.id ? updated : prev)
            setSpotifyMatcherConcert(null)
            setSpotifyPrompt(null)
          }}
          onClose={() => { setSpotifyMatcherConcert(null); setSpotifyPrompt(null) }}
        />
      )}
    </div>
  )
}
