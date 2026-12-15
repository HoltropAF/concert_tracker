// * Small hand-drawn SVGs for empty states. They use currentColor-friendly violet
// * tones, are decorative (aria-hidden) and have a fixed size, so nothing jumps.
const stroke = { fill: 'none', stroke: '#a78bfa', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
const soft = { fill: 'rgba(167,139,250,0.14)', stroke: 'none' }

const ART = {
  ticket: <><path {...soft} d="M10 22h60v10a5 5 0 0 0 0 10v10H10V42a5 5 0 0 0 0-10z" /><path {...stroke} d="M10 22h60v10a5 5 0 0 0 0 10v10H10V42a5 5 0 0 0 0-10z" /><path {...stroke} strokeDasharray="3 4" d="M52 24v26" /><path {...stroke} d="M20 33h20M20 41h14" /></>,
  search: <><circle {...soft} cx="36" cy="34" r="16" /><circle {...stroke} cx="36" cy="34" r="16" /><path {...stroke} d="m48 46 14 14" /><path {...stroke} d="M30 34h12" /></>,
  mic: <><rect {...soft} x="30" y="12" width="20" height="30" rx="10" /><rect {...stroke} x="30" y="12" width="20" height="30" rx="10" /><path {...stroke} d="M22 38a18 18 0 0 0 36 0M40 56v10M32 66h16" /></>,
  note: <><circle {...soft} cx="28" cy="52" r="9" /><circle {...stroke} cx="28" cy="52" r="9" /><path {...stroke} d="M37 52V20l26-6v30" /><circle {...stroke} cx="54" cy="44" r="9" /></>,
  camera: <><rect {...soft} x="10" y="24" width="60" height="38" rx="7" /><rect {...stroke} x="10" y="24" width="60" height="38" rx="7" /><path {...stroke} d="M28 24l4-8h16l4 8" /><circle {...stroke} cx="40" cy="43" r="10" /></>,
  pin: <><path {...soft} d="M40 66S20 46 20 33a20 20 0 0 1 40 0c0 13-20 33-20 33z" /><path {...stroke} d="M40 66S20 46 20 33a20 20 0 0 1 40 0c0 13-20 33-20 33z" /><circle {...stroke} cx="40" cy="33" r="7" /></>,
  people: <><circle {...soft} cx="30" cy="30" r="10" /><circle {...stroke} cx="30" cy="30" r="10" /><path {...stroke} d="M12 62c0-11 8-18 18-18s18 7 18 18" /><circle {...stroke} cx="54" cy="34" r="8" /><path {...stroke} d="M52 46c9 0 16 6 16 16" /></>,
  calendar: <><rect {...soft} x="12" y="18" width="56" height="46" rx="7" /><rect {...stroke} x="12" y="18" width="56" height="46" rx="7" /><path {...stroke} d="M12 32h56M28 12v12M52 12v12" /><path {...stroke} d="M30 46l7 7 13-13" /></>,
}

// * The empty states pass an emoji; map it to a drawing so call sites stay unchanged.
const BY_ICON = { '🎫': 'ticket', '🔍': 'search', '🎤': 'mic', '🎵': 'note', '📷': 'camera', '📍': 'pin', '👥': 'people', '📅': 'calendar' }

export function artFor(icon) { return BY_ICON[icon] || null }

export default function EmptyArt({ icon }) {
  const key = artFor(icon)
  if (!key) return null
  return <svg className="empty-art" width="72" height="72" viewBox="0 0 80 80" aria-hidden="true" focusable="false" style={{ display: 'block', margin: '0 auto 10px' }}>{ART[key]}</svg>
}
