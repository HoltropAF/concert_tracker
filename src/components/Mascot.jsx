// * The little compass with a face, for empty pages: smiling when there is nothing yet, with a
// * magnifying glass when a search finds nothing. Decorative; it only floats when motion is on.
export default function Mascot({ search = false, size = 92 }) {
  return (
    <svg className="st-mascot" width={size} height={size} viewBox="0 0 96 96" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ color: 'var(--accent)', display: 'block', margin: '0 auto 10px' }}>
      <circle cx="48" cy="48" r="42" strokeDasharray="56 10" />
      <path d="M48 9l7 21H41zM48 87l-7-21h14zM9 48l21-7v14zM87 48l-21 7V41z" fill="currentColor" stroke="none" />
      <circle cx="48" cy="48" r="21" fill="#13131f" />
      <circle cx="41" cy="45" r="2.4" fill="currentColor" stroke="none" /><circle cx="55" cy="45" r="2.4" fill="currentColor" stroke="none" />
      {search ? <><circle cx="48" cy="56" r="3" /><circle cx="68" cy="68" r="13" fill="#13131f" fillOpacity="0.85" /><path d="m77 77 13 13" strokeWidth="4" /></> : <path d="M41 54q7 6 14 0" />}
    </svg>
  )
}
