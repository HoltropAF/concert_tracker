import { setlistMoments } from '../lib/criedTag'
import { performanceSongs } from '../lib/setlistRows'

// * The choices for "what made you cry": the songs, then the other moments of the setlist.
export default function CriedOptions({ setlist }) {
  const songs = performanceSongs(setlist).map(song => typeof song === 'string' ? song : song?.name || '').filter(Boolean)
  const moments = setlistMoments(setlist)
  const options = list => list.map((name, i) => <option key={i} value={name}>{name}</option>)
  return <>
    <option value="">Not sure / whole show</option>
    {moments.length > 0 ? <><optgroup label="Moments">{options(moments)}</optgroup><optgroup label="Songs">{options(songs)}</optgroup></> : options(songs)}
  </>
}
