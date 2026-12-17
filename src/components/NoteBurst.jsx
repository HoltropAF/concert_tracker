const SHAPES = ['♪', '♫', '♩']
const COLOURS = ['#f472b6', '#38bdf8', '#a78bfa']
// Where each note flies: left and up, then round to the right.
const PATHS = [[-62, -34], [-38, -66], [0, -78], [40, -64], [64, -30], [-66, 8], [66, 12]]

// * Notes that fly out of a record when it is tapped. A new `run` plays them again.
export default function NoteBurst({ run }) {
  if (!run) return null
  return (
    <span key={run} className="st-burst" aria-hidden="true">
      {PATHS.map(([x, y], i) => <span key={i} style={{ '--x': `${x}px`, '--y': `${y}px`, color: COLOURS[i % 3], animationDelay: `${i * 0.05}s` }}>{SHAPES[i % 3]}</span>)}
    </span>
  )
}
