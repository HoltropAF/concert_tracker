// * Flat, self-made drawings for the Year in review slides. They use the slide's own
// * text colour, so there are no extra colours, gradients or glows.
const common = { viewBox: '0 0 100 100', 'aria-hidden': true, focusable: false, fill: 'currentColor' }

export default function YearArt({ kind, size = 96 }) {
  const p = { ...common, width: size, height: size }
  switch (kind) {
    case 'mic': return <svg {...p}><rect x="38" y="10" width="24" height="44" rx="12" /><path d="M26 46a24 24 0 0 0 48 0" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" /><path d="M50 72v18M38 90h24" stroke="currentColor" strokeWidth="6" strokeLinecap="round" /></svg>
    case 'pin': return <svg {...p}><path d="M50 92S22 62 22 40a28 28 0 0 1 56 0c0 22-28 52-28 52z" /><circle cx="50" cy="40" r="10" fill="var(--slide-bg, #fff)" /></svg>
    case 'note': return <svg {...p}><ellipse cx="32" cy="76" rx="16" ry="12" /><rect x="42" y="18" width="7" height="58" /><path d="M42 18l36 10v16L42 34z" /></svg>
    case 'heart': return <svg {...p}><path d="M50 86C10 58 22 22 50 40c28-18 40 18 0 46z" /></svg>
    case 'people': return <svg {...p}><circle cx="32" cy="34" r="14" /><path d="M8 84a24 24 0 0 1 48 0z" /><circle cx="70" cy="38" r="12" /><path d="M50 86a20 20 0 0 1 40 0z" /></svg>
    case 'star': return <svg {...p}><path d="M50 8l12.600 25.600 28.200 4.100-20.400 19.900 4.800 28.100L50 72.400 25 85.700l4.800-28.100L9.400 37.700l28.200-4.100z" /></svg>
    case 'calendar': return <svg {...p}><rect x="12" y="20" width="76" height="68" rx="8" /><rect x="20" y="40" width="60" height="40" fill="var(--slide-bg, #fff)" /><rect x="28" y="8" width="8" height="20" rx="3" /><rect x="64" y="8" width="8" height="20" rx="3" /></svg>
    default: return <svg {...p}><path d="M8 28a6 6 0 0 1 6-6h72a6 6 0 0 1 6 6v10a12 12 0 0 0 0 24v10a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V62a12 12 0 0 0 0-24z" /><path d="M64 28v44" stroke="var(--slide-bg, #fff)" strokeWidth="4" strokeDasharray="6 6" /></svg>
  }
}
