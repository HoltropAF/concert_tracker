import { useEffect } from 'react'
import { useRememberedState } from '../components/NavigationMemory'

// * A list keeps its place: opening something starts at the top, going back returns to the row
// * you tapped. `open` is whether something is open on top of the list.
export function useScrollReturn(key, open) {
  const [saved] = useRememberedState(`${key}.scroll`, () => ({ top: 0 }))
  useEffect(() => {
    const el = document.getElementById('content-scroll')
    if (!el) return
    if (open) { el.scrollTop = 0; return }
    let frame = 0, tries = 0, settled = false
    const track = () => { if (settled) saved.top = el.scrollTop }
    const restore = () => {
      el.scrollTop = saved.top
      // The list can still be appearing: try again until it is long enough.
      if (Math.abs(el.scrollTop - saved.top) > 2 && tries++ < 40) frame = requestAnimationFrame(restore)
      else settled = true
    }
    restore()
    el.addEventListener('scroll', track, { passive: true })
    const touch = () => { settled = true; cancelAnimationFrame(frame) }
    el.addEventListener('pointerdown', touch, { passive: true })
    return () => { cancelAnimationFrame(frame); el.removeEventListener('scroll', track); el.removeEventListener('pointerdown', touch) }
  }, [open])
}
