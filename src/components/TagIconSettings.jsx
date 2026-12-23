import { useState } from 'react'
import MergeTags from './MergeTags'
import ShowIcon from './ShowIcon'
import { isBarricade } from '../lib/barricade'
import { usedTags } from '../lib/mergeTags'
import { AUTO_ICONS, ICON_CHOICES, MAX_ICONS, STANDARD_ADDONS, iconFor, lineFor, sameName } from '../lib/showIcons'

// * The icon style, one strip with every icon (tap for its name), and your own tags.
export default function TagIconSettings({ tags, concerts = [], onMerge, addons, chosen = {}, iconStyle = 'colour', onTags, onChosen, onStyle, Choice }) {
  const [open, setOpen] = useState('')
  const [name, setName] = useState('')
  const [shown, setShown] = useState('')
  const [merging, setMerging] = useState(false)
  const every = usedTags(concerts, tags)
  const add = () => {
    const tag = name.trim()
    if (!tag || tags.includes(tag) || isBarricade(tag)) return
    onTags([...tags, tag]); setName(''); setOpen(tag)
  }
  const picture = (key, icon, title) => icon ? <ShowIcon icon={icon} line={lineFor(key, icon, { iconStyle })} label={title} /> : <i>off</i>
  // * The standard add-ons are always shown, next to the ones you named yourself.
  const all = [...addons, ...STANDARD_ADDONS.filter(name => !addons.some(own => sameName(own) === sameName(name)))]
  const overview = [...all.map(addon => ['addon:' + addon, addon]), ...AUTO_ICONS.map(([key, title]) => [key, title])]
  return (
    <div className="st-icons">
      <Choice label="Icon style" sub={`A show card shows up to ${MAX_ICONS}; pick which when editing a show.`} value={iconStyle} options={[{ id: 'colour', label: 'Colourful' }, { id: 'theme', label: 'Theme' }]} onChange={onStyle} />
      <div className="st-icons__strip">
        {overview.map(([key, title]) => <button type="button" key={key} aria-label={title} aria-pressed={shown === title} onClick={() => setShown(shown === title ? '' : title)}>{picture(key, iconFor(key, chosen), title)}</button>)}
      </div>
      <p aria-live="polite">{shown ? shown + (overview.some(([key, title]) => title === shown && !iconFor(key, chosen)) ? ': no icon' : '') : 'Tap an icon to see its name.'}</p>
      <div className="st-icons__head"><h4>Your tags</h4>{onMerge && every.length > 1 && <button type="button" onClick={() => { setMerging(!merging); setOpen('') }}>{merging ? 'Cancel' : 'Merge tags'}</button>}</div>
      {merging ? <MergeTags tags={every} concerts={concerts} chosen={chosen} picture={picture} onMerge={onMerge} onDone={() => setMerging(false)} /> : <>
      <div className="st-icons__tags">
        {tags.map(tag => <button type="button" key={tag} aria-expanded={open === tag} onClick={() => setOpen(open === tag ? '' : tag)}>{picture('tag:' + tag, iconFor('tag:' + tag, chosen), tag)} {tag}</button>)}
      </div>
      {tags.includes(open) && (
        <div className="st-icons__choices">
          {ICON_CHOICES.map(choice => <button type="button" className="st-icons__pick" key={choice} aria-label={choice === 'FENCE' ? 'Heart fence' : choice} aria-pressed={iconFor('tag:' + open, chosen) === choice} onClick={() => { onChosen({ ...chosen, ['tag:' + open]: choice }); setOpen('') }}>{picture('tag:' + open, choice, choice === 'FENCE' ? 'Heart fence' : choice)}</button>)}
          <button type="button" className="st-icons__none" onClick={() => { onChosen({ ...chosen, ['tag:' + open]: '' }); setOpen('') }}>No icon</button>
          {open !== 'Cried' && <button type="button" className="st-icons__none" onClick={() => { onTags(tags.filter(x => x !== open)); setOpen('') }}>Remove tag</button>}
        </div>
      )}
      <div className="st-icons__add"><input aria-label="New tag" value={name} placeholder="New tag…" onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /><button type="button" onClick={add}>Add</button></div>
      </>}
    </div>
  )
}
