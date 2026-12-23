import ShowIcon from './ShowIcon'
import { MAX_ICONS, allIcons, showIcons } from '../lib/showIcons'

// * Which icons this show gets on the Shows page. A third choice replaces the oldest.
export default function CardIconPicker({ show, settings, onChange }) {
  const all = allIcons(show, settings)
  if (!all.length) return null
  const picked = showIcons(show, settings).map(item => item.key)
  const toggle = key => onChange(picked.includes(key) ? picked.filter(x => x !== key) : [...picked, key].slice(-MAX_ICONS))
  return (
    <div className="st-cardicons">
      <p>On the Shows page · pick up to {MAX_ICONS}</p>
      <div>
        {all.map(item => <button type="button" key={item.key} aria-pressed={picked.includes(item.key)} onClick={() => toggle(item.key)}><ShowIcon icon={item.icon} line={item.line} label={item.label} /> {item.label}</button>)}
      </div>
    </div>
  )
}
