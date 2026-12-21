// * Left/right swipe between the sections of a page. Kept away from anything that scrolls or
// * drags sideways itself (maps, photo strips, sliders, text fields) and from the screen edges,
// * where the phone's own back gesture lives.
export const EDGE = 24

// * +1 for the next section (swipe left), -1 for the previous one, 0 when it was not a swipe.
export function swipeDirection(start, end, width) {
  if (!start || !end) return 0
  if (start.x < EDGE || start.x > width - EDGE) return 0
  const dx = end.x - start.x, dy = end.y - start.y
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.3 || end.t - start.t > 1000) return 0
  return dx < 0 ? 1 : -1
}

export const stepIn = (ids, current, dir) => {
  const i = ids.indexOf(current)
  return i < 0 || !dir ? null : ids[i + dir] ?? null
}

export function swipeBlocked(target) {
  for (let el = target; el && el.nodeType === 1; el = el.parentElement) {
    if (el.matches('input, textarea, select, dialog, .leaflet-container, [data-no-swipe], [role="slider"]')) return true
    if (el.id === 'content-scroll') return false
    if (el.scrollWidth > el.clientWidth + 2 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true
  }
  return false
}
