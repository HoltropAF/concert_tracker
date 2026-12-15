// * Easter-egg detectors. Pure state machines so they can be tested without a DOM.
// * They never block normal use: the callers only listen, never prevent default.

export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

// * Feeds keys one at a time; returns true once the whole sequence has been typed.
export function createSequenceMatcher(sequence = KONAMI) {
  let index = 0
  return key => {
    const k = key.length === 1 ? key.toLowerCase() : key
    if (k === sequence[index]) index += 1
    else index = k === sequence[0] ? 1 : 0
    if (index === sequence.length) { index = 0; return true }
    return false
  }
}

// * N taps within `windowMs` of each other (each tap restarts the window).
export function createTapCounter(count = 7, windowMs = 1500) {
  let taps = 0
  let last = 0
  return (now = Date.now()) => {
    taps = now - last <= windowMs ? taps + 1 : 1
    last = now
    if (taps >= count) { taps = 0; return true }
    return false
  }
}

// * Typing in a field must never trigger the Konami code.
export function isTypingTarget(target) {
  const tag = target?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!target?.isContentEditable
}
