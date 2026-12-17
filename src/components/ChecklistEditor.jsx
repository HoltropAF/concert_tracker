import { useState } from 'react'
import { preparationItems, defaultPreparationItems } from '../lib/showDay'

// * The "Ready to go" checklist in Settings. Ticked items show on upcoming shows; the pen
// * lets you remove items or add your own. The whole list is kept, so an unticked item of
// * your own stays.
export default function ChecklistEditor({ settings, onChange }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const selected = preparationItems(settings)
  const base = Array.isArray(settings.showChecklistList)
    ? settings.showChecklistList.filter(item => typeof item === 'string' && item.trim())
    : [...defaultPreparationItems, ...preparationItems({ showChecklistText: settings.showChecklistText })]
  const list = [...new Set([...base, ...selected])]
  const add = event => {
    event.preventDefault()
    const item = text.trim()
    if (!item || list.length >= 20) return
    onChange([...new Set([...list, item])], [...new Set([...selected, item])])
    setText('')
  }
  return (
    <div className="st-check">
      <div className="st-check__head">
        <span>Ready to go checklist</span>
        <button type="button" aria-label={editing ? 'Finish editing the checklist' : 'Edit the checklist'} aria-pressed={editing} onClick={() => setEditing(e => !e)}>{editing ? '✓' : '✎'}</button>
      </div>
      <p>{editing ? 'Remove with ×, or add your own below.' : 'Choose the items shown on upcoming shows and the Today panel.'}</p>
      {list.map(item => editing ? (
        <div key={item} className="st-check__row">
          <span>{item}</span>
          <button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(list.filter(x => x !== item), selected.filter(x => x !== item))}>×</button>
        </div>
      ) : (
        <label key={item} className="st-check__row">
          <span>{item}</span>
          <input type="checkbox" role="switch" checked={selected.includes(item)} onChange={e => onChange(list, e.target.checked ? [...selected, item] : selected.filter(x => x !== item))} />
        </label>
      ))}
      {editing && list.length < 20 && (
        <form className="st-check__add" onSubmit={add}>
          <input aria-label="New checklist item" value={text} maxLength={40} placeholder="Add your own, e.g. Lightstick" onChange={e => setText(e.target.value)} />
          <button type="submit" disabled={!text.trim()}>Add</button>
        </form>
      )}
    </div>
  )
}
