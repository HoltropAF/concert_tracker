// * One card icon: an emoji or the app's barricade, or a line drawing in the theme style.
export default function ShowIcon({ icon, label, line }) {
  if (line) return <span className="st-icon st-icon--line" title={label} aria-label={label} role="img"><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: line }} /></span>
  return (
    <span className="st-icon" title={label} aria-label={label} role="img">
      {icon !== 'FENCE' ? icon : (
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <g fill="#94a3b8"><rect x="1" y="9" width="34" height="5" rx="1.5" /><rect x="1" y="25" width="34" height="4" rx="1.5" />{[3, 10, 17, 24, 30].map(x => <rect key={x} x={x} y="11" width="3" height="16" />)}</g>
          <g fill="#556277"><rect x="2" y="28" width="5" height="7" rx="1.5" /><rect x="29" y="28" width="5" height="7" rx="1.5" /></g>
          <path fill="#f4587a" d="M18 14C10 9 9 3 13 1c3-1 5 1 5 3 0-2 2-4 5-3 4 2 3 8-5 13z" />
        </svg>
      )}
    </span>
  )
}
