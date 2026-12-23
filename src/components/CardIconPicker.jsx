import ShowIcon from './ShowIcon'
import { MAX_ICONS, allIcons, iconFor, lineFor, showIcons } from '../lib/showIcons'

// * Which icons this show gets on the Shows page. A third choice replaces the oldest.
// * Barricade is always offered; picking it also ticks the add-on on the ticket.
export default function CardIconPicker({ show, settings, onChange, onAddons }) {
  const all = allIcons(show, settings)
  const key = 'addon:Barricade'
  if (!all.some(item => item.key === key)) {
    const icon = iconFor(key, settings.tagIcons)
    if (icon) all.splice((show.tags || []).length, 0, { key, label: 'Barricade', icon, line: lineFor(key, icon, settings), missing: true })
  }
  const picked = showIcons(show, settings).map(item => item.key)
  const toggle = item => {
    if (item.missing) onAddons([...(show.ticketAddons || []), 'Barricade'])
    onChange(picked.includes(item.key) ? picked.filter(x => x !== item.key) : [...picked, item.key].slice(-MAX_ICONS))
  }
  return (
    <div className="st-cardicons">
      <p>On the Shows page · pick up to {MAX_ICONS}</p>
      <div>
        {all.map(item => <button type="button" key={item.key} aria-pressed={picked.includes(item.key)} onClick={() => toggle(item)}><ShowIcon icon={item.icon} line={item.line} label={item.label} /> {item.label}</button>)}
      </div>
    </div>
  )
}
