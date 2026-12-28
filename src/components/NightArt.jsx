import './NightArt.css'

// * Three small drawings, each for one place: a ticket torn at the door (sign-in), wristbands
// * (no festivals yet) and a taped setlist with nothing on it (no setlist yet). The same three
// * are in the wiki. Colours are their own, so themes leave them alone.
const CONFETTI = [[-34, -46, '#f472b6'], [-14, -62, '#facc15'], [12, -58, '#60a5fa'], [20, -40, '#2dd4bf'], [24, -10, '#f472b6'], [18, 34, '#facc15'], [6, 52, '#a78bfa'], [-22, 46, '#60a5fa'], [-42, 18, '#2dd4bf'], [26, 16, '#ffffff'], [10, -26, '#ffffff'], [-30, -12, '#facc15']]
const TEAR = Array.from({ length: 12 }, (_, i) => `L${i % 2 ? 96 : 103} ${22 + i * 11}`).join('')

export function TornTicket() {
  return (
    <svg className="st-torn" viewBox="0 0 360 168" role="img" aria-label="settracker, your concert log. Every. Show. Remembered." data-keep-colour="">
      <path d={`M103 11${TEAR}L103 154H340a14 14 0 0 0 14-14V25a14 14 0 0 0-14-14z`} fill="#1c1733" stroke="#4a3f78" strokeWidth="1.5" />
      <g textAnchor="middle" style={{ fontFamily: "'DM Mono', monospace" }}>
        <text x="229" y="55" fontSize="11" letterSpacing="2" fill="#b9aede">YOUR CONCERT LOG</text>
        <text x="229" y="91" fontSize="27" letterSpacing="-0.7" fill="#ece7fb" style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800 }}>set<tspan fill="#a78bfa">tracker</tspan></text>
        <text x="229" y="121" fontSize="11.5" letterSpacing="0.6" fill="#d5cbf5">Every. Show. Remembered.</text>
      </g>
      <g className="st-torn__stub">
        <path d={`M99 11${TEAR.replace(/L103/g, 'L99').replace(/L96/g, 'L92')}L99 154H20a14 14 0 0 1-14-14V25a14 14 0 0 1 14-14z`} fill="#a78bfa" />
        <image href="/icon-192.png" x="21" y="32" width="58" height="58" style={{ clipPath: 'inset(0 round 13px)' }} />
        <text x="50" y="112" fontSize="10" letterSpacing="1" textAnchor="middle" fill="#1b1533" style={{ fontFamily: "'DM Mono', monospace" }}>ADMIT ONE</text>
        <text x="50" y="128" fontSize="8.5" textAnchor="middle" fill="#1b1533" style={{ fontFamily: "'DM Mono', monospace" }}>keep forever</text>
      </g>
      {CONFETTI.map(([x, y, colour], i) => <rect key={i} className="st-torn__bit" x="96" y="82" width={i % 3 ? 5 : 7} height={i % 2 ? 7 : 5} rx="1" fill={colour} style={{ '--to': `translate(${x}px, ${y}px) rotate(${i * 47}deg)` }} />)}
    </svg>
  )
}

const BANDS = [['#f472b6', -7, 26, 'NIGHT ONE'], ['#2dd4bf', 6, 94, 'NIGHT THREE'], ['#231c42', 0, 60, 'NIGHT TWO']]
export function EmptyWristbands() {
  return (
    <svg viewBox="0 -8 300 136" aria-hidden="true" data-keep-colour="" style={{ display: 'block', width: '100%', maxWidth: 300, margin: '0 auto' }}>
      {BANDS.map(([colour, turn, y, label], i) => (
        <g key={label} transform={`rotate(${turn} 150 ${y})`}>
          <rect x="8" y={y - 14} width="284" height="28" rx="6" fill={colour} stroke={i === 2 ? '#a78bfa' : 'none'} />
          <path d={`M14 ${y - 9.5}H286M14 ${y + 9.5}H286`} stroke={i === 2 ? '#a78bfa' : '#fff'} strokeOpacity="0.75" strokeDasharray="5 3" />
          {i === 2 && <rect x="40" y={y - 19} width="38" height="38" rx="8" fill="#8f84b8" />}
          {i === 2 && <image href="/icon-192.png" x="44" y={y - 15} width="30" height="30" style={{ clipPath: 'inset(0 round 6px)' }} />}
          <text x={i === 2 ? 180 : 150} y={y + 4.5} textAnchor="middle" fontSize="12" letterSpacing="1" fill={i === 2 ? '#ece7fb' : '#1b1533'} style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800 }}>{label}</text>
        </g>
      ))}
    </svg>
  )
}

export function EmptySetlist() {
  return (
    <div style={{ textAlign: 'center', padding: '14px 0 10px' }}>
      <svg viewBox="0 0 200 190" width="180" aria-hidden="true" data-keep-colour="" style={{ display: 'block', margin: '0 auto 8px' }}>
        <g transform="rotate(-4 100 95)">
          <rect x="26" y="16" width="148" height="160" rx="2" fill="#f6f1e4" />
          <g fill="#1b1533" style={{ fontFamily: "'Fraunces', serif", fontStyle: 'italic', fontWeight: 600 }}>
            <text x="42" y="46" fontSize="17">Setlist, tonight</text>
            {[1, 2, 3, 4].map(n => <text key={n} x="42" y={54 + n * 25} fontSize="14">{n}.</text>)}
          </g>
          <path d="M42 53q30-5 60-1t54-2" fill="none" stroke="#db2777" strokeWidth="2" strokeLinecap="round" />
          <path d="M60 80H154M60 105H138M60 130H148M60 155H124" stroke="#1b1533" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="1 5" strokeLinecap="round" />
        </g>
        <g fill="#6d5bd0"><rect x="8" y="18" width="46" height="14" transform="rotate(-42 31 25)" /><rect x="142" y="8" width="46" height="14" transform="rotate(36 165 15)" /></g>
      </svg>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: "'DM Mono', monospace" }}>no setlist logged</div>
    </div>
  )
}
