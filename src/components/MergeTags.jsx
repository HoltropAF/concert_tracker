import { useState } from 'react'
import { mergedName, showsWithAny } from '../lib/mergeTags'
import { ICON_CHOICES, iconFor } from '../lib/showIcons'

// * Pick two or more tags, name the new one, then confirm.
export default function MergeTags({ tags, concerts, chosen, picture, onMerge, onDone }) {
  const [from, setFrom] = useState([])
  const [typed, setTyped] = useState('')
  const [picked, setPicked] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const to = mergedName(typed, from, tags)
  const known = tags.includes(to)
  const icon = picked ?? iconFor('tag:' + (known ? to : from[0] || to), chosen)
  const ready = from.length > 1 && !!to
  const count = showsWithAny(concerts, from).length
  const gone = from.filter(tag => tag !== to)
  const toggle = tag => { setFrom(from.includes(tag) ? from.filter(x => x !== tag) : [...from, tag]); setConfirming(false) }
  const merge = async () => {
    setBusy(true)
    const done = await onMerge(from, to, icon)
    setBusy(false)
    if (done) onDone()
  }
  return (
    <div className="st-merge">
      <p>Tap the tags to merge.</p>
      <div className="st-icons__tags">
        {tags.map(tag => <button type="button" key={tag} aria-pressed={from.includes(tag)} disabled={busy} onClick={() => toggle(tag)}>{picture('tag:' + tag, iconFor('tag:' + tag, chosen), tag)} {tag}</button>)}
      </div>
      {from.length > 1 && !confirming && <>
        <div className="st-icons__add"><input aria-label="Name of the merged tag" placeholder="Name of the new tag…" value={from.includes('Cried') ? 'Cried' : typed} disabled={from.includes('Cried')} onChange={e => setTyped(e.target.value)} /></div>
        {from.includes('Cried') && <p>Cried is built in, so it keeps its name.</p>}
        <div className="st-icons__choices">
          {ICON_CHOICES.map(choice => <button type="button" className="st-icons__pick" key={choice} aria-label={choice === 'FENCE' ? 'Heart fence' : choice} aria-pressed={icon === choice} onClick={() => setPicked(choice)}>{picture('tag:new', choice, choice === 'FENCE' ? 'Heart fence' : choice)}</button>)}
          <button type="button" className="st-icons__none" aria-pressed={icon === ''} onClick={() => setPicked('')}>No icon</button>
        </div>
        <button type="button" className="st-merge__go" disabled={!ready} onClick={() => setConfirming(true)}>Merge {from.length} tags</button>
      </>}
      {ready && confirming && <div className="st-merge__confirm" role="alertdialog" aria-label="Confirm merge">
        <p><strong>{count} show{count === 1 ? '' : 's'}</strong> will have the tag <strong>{to}</strong>. {gone.join(', ')} {gone.length === 1 ? 'is' : 'are'} removed. This cannot be undone.</p>
        <div>
          <button type="button" className="st-merge__go" disabled={busy} onClick={merge}>{busy ? 'Merging…' : 'Merge'}</button>
          <button type="button" className="st-icons__none" disabled={busy} onClick={() => setConfirming(false)}>Back</button>
        </div>
      </div>}
    </div>
  )
}
