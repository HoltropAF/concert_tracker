import { useEffect, useState } from 'react'
import { countdownFor } from '../lib/countdown'

// * One clock for every countdown on screen: ticks every 30 s on the day, otherwise
// * every 5 minutes, and pauses while the tab is hidden.
export function useNow(fast) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => { if (!document.hidden) setNow(new Date()) }
    const id = setInterval(tick, fast ? 30000 : 300000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [fast])
  return now
}

// * Small chip: "in 12 days", "Tomorrow", or "Tonight!" with a soft glow. The glow is
// * a static shadow when Reduce Motion is on (see fun.css).
export default function CountdownChip({ concert, align = 'right' }) {
  const first = countdownFor(concert)
  const now = useNow(first?.kind === 'tonight')
  const c = countdownFor(concert, now)
  if (!c || c.kind === 'past') return null
  return (
    <span className={c.glow ? 'tonight-glow' : undefined}
      style={{ display: 'inline-block', maxWidth: '100%', fontSize: 10, fontFamily: "'DM Mono', monospace", fontWeight: c.glow ? 700 : 400, color: c.glow ? '#facc15' : '#818cf8', padding: c.glow ? '2px 8px' : 0, borderRadius: 99, border: c.glow ? '1px solid #facc15' : 'none', textAlign: align, overflowWrap: 'anywhere' }}>
      {c.text}{c.detail ? ` ${c.detail}` : ''}
    </span>
  )
}
