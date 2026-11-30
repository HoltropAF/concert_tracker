// Props that make a clickable card or row usable without a mouse: it can be reached with Tab,
// screen readers call it a button, and Enter or Space press it like a click.
export function pressable(onPress) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: onPress,
    onKeyDown: e => {
      if (e.target !== e.currentTarget) return
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPress(e) }
    },
  }
}
