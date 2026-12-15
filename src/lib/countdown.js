// * Countdown wording for upcoming shows. Pure: pass `now`, get text back.
// * Days are counted on the device's calendar, so "Tonight!" starts at midnight local
// * time and the label never depends on the time zone of the server.
const dayNumber = (iso, offsetHours = 0) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : null
}
const today = now => Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)

// * kind: 'tonight' | 'tomorrow' | 'days' | 'past' | null (no usable date)
export function countdownFor(concert, now = new Date()) {
  const d = dayNumber(concert?.date)
  if (d == null || concert?.wishlist || concert?.date === '9999-12-31') return null
  const days = d - today(now)
  if (days < 0) return { kind: 'past', days, text: '', glow: false }
  if (days === 0) {
    let detail = ''
    if (/^\d{2}:\d{2}$/.test(concert.showTime || '')) {
      const [h, m] = concert.showTime.split(':').map(Number)
      const mins = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m) - now) / 60000)
      if (mins > 0 && mins < 24 * 60) detail = mins >= 60 ? `in ${Math.floor(mins / 60)}h ${mins % 60}m` : `in ${mins}m`
    }
    return { kind: 'tonight', days, text: 'Tonight!', detail, glow: true }
  }
  if (days === 1) return { kind: 'tomorrow', days, text: 'Tomorrow', detail: '', glow: false }
  return { kind: 'days', days, text: `in ${days} days`, detail: '', glow: false }
}

// * How often a live label needs to refresh: every 30 s on the day, otherwise every 5 minutes.
export const refreshInterval = concert => countdownFor(concert)?.kind === 'tonight' ? 30000 : 300000
