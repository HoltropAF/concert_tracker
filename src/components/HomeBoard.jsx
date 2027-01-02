import { useRef, useState } from 'react'
import ModalOverlay from './ModalOverlay.jsx'
import { swipeDirection } from '../lib/swipe.js'

const DIALOG = { position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(5,5,10,.55)' }
const euro = n => (n >= 1000 ? `€${(n / 1000).toFixed(1)}k` : `€${n}`)
const shortDate = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const icon = children => <svg width="19" height="19" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
const ICONS = {
  add: icon(<><path fill="rgba(167,139,250,.3)" d="M3 8h20v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" /><path d="M13 10v6M10 13h6" /></>),
  log: icon(<><path fill="rgba(244,114,182,.3)" d="M6 3h14v20H6z" /><path d="M10 9h6M10 13h6M10 17h4" /></>),
  library: icon(<><path d="M5 4h4v18H5zM11 4h4v18h-4z" /><path fill="rgba(244,114,182,.3)" d="M17 6l4-1 3 16-4 1z" /></>),
  finish: icon(<><circle cx="13" cy="13" r="10" fill="rgba(244,114,182,.3)" /><path d="M8 13.5l3.5 3.5 6.5-7.5" /></>),
}

// * One column per month or year. The columns stay in place between views, so the bars
// * grow, shrink and slide to their new values.
// * The All page uses a slightly lighter tint of the three colours, so it reads apart from a single year.
const TINTS = { year: ['#38bdf8', '#a78bfa', '#f472b6'], all: ['#7dd3fc', '#c4b5fd', '#f9a8d4'] }

function Plot({ columns, title, all }) {
  const [cShows, cSpent, cFest] = all ? TINTS.all : TINTS.year
  const n = columns.length || 1
  const slots = Math.max(12, columns.length)
  const maxCount = Math.max(1, ...columns.map(c => c.count))
  const maxMoney = Math.max(1, ...columns.map(c => c.spent + c.festivals))
  const summary = columns.filter(c => c.count).map(c => `${c.name}: ${c.count} shows, €${c.spent + c.festivals}`).join('; ')
  return (
    <div role="img" aria-label={`${title}. ${summary || 'No shows.'}`}>
      <div className="st-plot__head" aria-hidden="true">
        <b>{title}</b>
        <span><i style={{ background: cShows }} />shows</span>
        <span><i style={{ background: cSpent }} />spent</span>
        <span><i style={{ background: cFest }} />festivals</span>
      </div>
      <div className="st-plot" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => {
          const on = i < columns.length
          const c = on ? columns[i] : { label: '', count: 0, spent: 0, festivals: 0 }
          const up = (c.count / maxCount) * 70
          const down = (c.spent / maxMoney) * 74
          const fest = (c.festivals / maxMoney) * 74
          const money = c.spent + c.festivals
          return (
            <div key={i} className="st-plot__col" style={{ left: `${((Math.min(i, n - 1) + 0.5) / n) * 100}%`, width: `min(22px, ${100 / n}% - 2px)`, opacity: on ? (c.upcoming ? 0.45 : 1) : 0 }}>
              <em style={{ top: 83 - up - 14 }}>{c.count || ''}</em>
              <i style={{ top: 83 - up, height: up, background: cShows }} />
              <span style={{ color: c.count ? '#e2e0ff' : '#6b6894' }}>{c.label}</span>
              <i style={{ top: 100, height: down, background: cSpent }} />
              <i style={{ top: 100 + down, height: fest, background: cFest }} />
              <em style={{ top: 102 + down + fest }}>{money ? euro(money) : ''}</em>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// * All-time favourites in the order you ranked them, number 1 on top; the pen changes the ranking.
function Faves({ faves, shows, onToggle, onMove, onOpen, Photo }) {
  const [picking, setPicking] = useState(false)
  const full = faves.length >= 5
  return (
    <div>
      <div className="st-faves__head">
        <span>★ Your all-time faves</span>
        <button type="button" aria-label="Change your all-time faves" aria-haspopup="dialog" onClick={() => setPicking(true)}>✎</button>
      </div>
      {faves.length === 0 ? <p className="st-faves__empty">No all-time faves yet — tap the pen to pick up to 5 shows.</p> : (
        <ol className="st-faves">
          {faves.map((c, i) => (
            <li key={c.id}>
              <button type="button" onClick={() => onOpen(c)}>
                <em className="st-faves__n" data-keep-colour="" data-medal={i < 3 ? i + 1 : undefined}>{i + 1}</em>
                <i>{c.photo ? <Photo path={c.photo} pos={c.photoPos} variant="memories" style={{ width: '100%', height: '100%' }} /> : (c.artist || '?').slice(0, 1).toUpperCase()}</i>
                <span><b>{c.artist}</b>{c.tour && <u>{c.tour}</u>}</span>
                <small>{(c.date || '').slice(0, 4)}</small>
              </button>
            </li>
          ))}
        </ol>
      )}
      {picking && (
        <ModalOverlay label="Change your all-time faves" style={DIALOG} onDismiss={() => setPicking(false)}>
          <div className="st-finish">
            <div className="st-finish__head"><h2>Your faves · {faves.length} of 5</h2><button type="button" aria-label="Close" onClick={() => setPicking(false)}>×</button></div>
            {faves.length > 1 && (
              <div className="st-rank" role="group" aria-label="Rank your faves">
                {faves.map((c, i) => (
                  <div key={c.id}>
                    <em className="st-faves__n" data-keep-colour="" data-medal={i < 3 ? i + 1 : undefined}>{i + 1}</em>
                    <span><b>{c.artist}</b><small>{c.tour ? <u>{c.tour}</u> : <em>{shortDate(c.date)}</em>}</small></span>
                    <button type="button" aria-label={`Move ${c.artist} up`} disabled={i === 0} onClick={() => onMove(c, -1)}>▲</button>
                    <button type="button" aria-label={`Move ${c.artist} down`} disabled={i === faves.length - 1} onClick={() => onMove(c, 1)}>▼</button>
                  </div>
                ))}
              </div>
            )}
            {shows.map(c => (
              <button key={c.id} type="button" className="st-go" aria-pressed={!!c.favorite} disabled={full && !c.favorite} onClick={() => onToggle(c)}>
                <span><b>{c.artist}</b><small>{shortDate(c.date)}</small></span>
                <i className="st-go__star" aria-hidden="true">{c.favorite ? '★' : '☆'}</i>
              </button>
            ))}
            {shows.length === 0 && <p className="st-faves__empty">Add a past show first.</p>}
          </div>
        </ModalOverlay>
      )}
    </div>
  )
}

function Row({ name, title, note, count, onClick }) {
  return (
    <button type="button" className="st-go" onClick={onClick}>
      {ICONS[name]}
      <span><b>{title}</b>{note && <small>{note}</small>}</span>
      {count > 0 && <em>{count}</em>}
      <i aria-hidden="true">›</i>
    </button>
  )
}

// * The lower part of "all the music": the plot (swipe for the next year) or the favourites,
// * and shortcuts that rest just above the bottom bar.
export default function HomeBoard({ page, pages, onPage, columns, title, faves, pickable, onToggleFave, onMoveFave, onOpen, Photo, unfinished, toLog, onAdd, onLog, onLibrary }) {
  const start = useRef(null)
  const [listOpen, setListOpen] = useState(false)
  const at = pages.indexOf(page)
  const down = e => { start.current = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null }
  const up = e => {
    const dir = swipeDirection(start.current, { x: e.clientX, y: e.clientY, t: e.timeStamp }, window.innerWidth)
    start.current = null
    const next = dir && pages[at + dir]
    if (next) onPage(next)
  }
  return (
    <>
      <div className="st-board" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { start.current = null }}>
        {/* The same hand-drawn line as under the title, drawn round the plot. */}
        <svg className="st-board__edge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M5 1.6Q30 .5 52 1.4T95 1.2Q99 1.6 98.8 6T99.2 50 98.6 94Q98 98.6 93 98.4T50 99 7 98.4Q1.8 98 1.2 93T.8 50 1.2 7Q1.2 2 5 1.6Z" /></svg>
        <div key={page === 'atf' ? 'atf' : 'plot'} className="tab-fade-in">
          {page === 'atf' ? <Faves faves={faves} shows={pickable} onToggle={onToggleFave} onMove={onMoveFave} onOpen={onOpen} Photo={Photo} /> : <Plot columns={columns} title={title} all={page === 'all'} />}
        </div>
      </div>
      <div className="st-board__dots" aria-hidden="true">{pages.map(p => <i key={p} className={p === page ? 'on' : undefined} />)}</div>
      <div className="st-goes">
        <Row name="add" title="Add a show" onClick={onAdd} />
        <Row name="log" title={toLog ? 'Log your last show' : 'Log last night'} note={toLog ? `${toLog.artist} · ${shortDate(toLog.date)}` : 'add the show you just saw'} onClick={onLog} />
        <Row name="library" title="Your library" note="artists, songs, venues, friends" onClick={onLibrary} />
        {unfinished.length > 0 && <Row name="finish" title="Finish your shows" note="missing a setlist, rating or photo" count={unfinished.length} onClick={() => setListOpen(true)} />}
      </div>
      {listOpen && (
        <ModalOverlay label="Shows to finish" style={DIALOG} onDismiss={() => setListOpen(false)}>
          <div className="st-finish">
            <div className="st-finish__head"><h2>Still to finish</h2><button type="button" aria-label="Close" onClick={() => setListOpen(false)}>×</button></div>
            {unfinished.map(({ concert, missing }) => (
              <button key={concert.id} type="button" className="st-go" onClick={() => { setListOpen(false); onOpen(concert) }}>
                <span><b>{concert.artist}</b><small>{shortDate(concert.date)} · no {missing.join(', no ')}</small></span>
                <i aria-hidden="true">›</i>
              </button>
            ))}
          </div>
        </ModalOverlay>
      )}
    </>
  )
}
