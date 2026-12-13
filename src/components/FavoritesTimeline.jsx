export default function FavoritesTimeline({ shows }) {
  const datedShows = shows
    .map(show => ({ id: show.id, time: Date.parse(show.date + 'T00:00:00Z') }))
    .filter(show => Number.isFinite(show.time))
    .sort((a, b) => a.time - b.time)

  if (datedShows.length < 2) return null

  const first = datedShows[0].time
  const last = datedShows[datedShows.length - 1].time
  const firstYear = new Date(first).getUTCFullYear()
  const lastYear = new Date(last).getUTCFullYear()
  const dates = firstYear === lastYear ? String(firstYear) : firstYear + ' to ' + lastYear
  const span = last - first || 1

  return (
    <figure style={{ margin: '0 0 12px' }}>
      <figcaption style={{ color: '#aaa8c7', fontSize: 12 }}>
        {datedShows.length} favorite shows with dates · {dates}
      </figcaption>
      <svg aria-hidden="true" focusable="false" width="100%" height="28" viewBox="0 0 300 28">
        <line x1="10" y1="14" x2="290" y2="14" stroke="#2e2e50" strokeWidth="2" />
        {datedShows.map(({ id, time }) => (
          <circle key={id} cx={10 + ((time - first) / span) * 280} cy="14" r="5" fill="#facc15" />
        ))}
      </svg>
    </figure>
  )
}
