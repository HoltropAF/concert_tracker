// * A photo has two shapes in the app: square (lists, ATF, Memories) and wide (show page).
// * Each keeps its own { x, y, zoom }; these are the keys in `photoPos` that each shape writes.
export const SHAPES = [
  { key: 'square', label: 'Square', ratio: 1, variants: ['list', 'memories'] },
  { key: 'wide', label: 'Wide', ratio: 16 / 9, variants: ['detail'] },
]

// * The new photoPos after moving one shape. An older single position is kept for the other shape.
export function setShape(pos, shape, crop) {
  const { variants } = SHAPES.find(s => s.key === shape)
  const next = Object.fromEntries(variants.map(v => [v, { ...crop }]))
  if (pos && typeof pos.x === 'number') {
    const { x, y, zoom, ...rest } = pos
    return { ...rest, _legacy: { x, y: y ?? 50, zoom: zoom ?? 1 }, ...next }
  }
  return { ...(pos || {}), ...next }
}

// * Where the frame sits on the whole photo, in percent of the photo. It matches what CSS
// * object-fit: cover + object-position x% y% + scale(zoom) from that same point shows.
// * aspect = the photo's width / height, ratio = the frame's width / height.
export function frameRect({ x, y, zoom }, aspect, ratio) {
  const width = Math.min(1, ratio / aspect) / zoom * 100
  const height = width * aspect / ratio
  return { left: x / 100 * (100 - width), top: y / 100 * (100 - height), width, height }
}
