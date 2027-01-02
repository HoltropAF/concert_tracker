import { useEffect, useRef } from 'react'
import { LEVEL, createBackStack } from '../lib/backStack'

// * Makes the phone's back gesture close an overlay instead of leaving the PWA.
// * Pushes a dummy history entry while `enabled`, and calls `onBack` when the user
// * pops it. Mount this in any component that behaves like a modal or detail page.
// ! Every simultaneously-open overlay pushes its own entry, so mounting order and
// ! unmount order must be strictly nested — two siblings both calling this will
// ! fight over the same history stack.
// ! history.go(-1) is asynchronous, and that used to break every navigation where
// ! one overlay replaced another in a single commit. Opening a show from a friend's
// ! page unmounted the whole tab tree (ConcertTracker early-returns the concert
// ! detail), so FriendsView's cleanup queued a pop while ConcertDetail synchronously
// ! pushed its own entry. The queued pop then landed on ConcertDetail's entry,
// ! popstate fired, and the show closed itself in the same frame — it looked exactly
// ! like tapping the photo did nothing.
//
// * So pops are deferred by one tick and counted. A mount that happens in the same
// * tick cancels a pending pop and reuses that entry instead of pushing a new one,
// * which makes an unmount-then-mount pair a no-op on the history stack rather than
// * a race between them.
let pendingBackPops = 0;
let backPopTimer = null;
function scheduleBackPop() {
  pendingBackPops++;
  if (backPopTimer) return;
  backPopTimer = setTimeout(() => {
    backPopTimer = null;
    const depth = history.state?.appBackDepth ?? (history.state?.appBack ? 1 : 0);
    const n = Math.min(pendingBackPops, depth);
    pendingBackPops = 0;
    if (n > 0) {
      backStack.discardNextPop();
      history.go(-n);
    }
  }, 0);
}
function claimPendingBackPop() {
  if (pendingBackPops > 0) { pendingBackPops--; return true; }
  return false;
}

const backStack = createBackStack()
const dispatchAppBack=()=>backStack.back();
function push() {
  const depth = history.state?.appBackDepth ?? (history.state?.appBack ? 1 : 0)
  history.pushState({ appBack: true, appBackDepth: depth + 1 }, '')
}
export function useBackButton(onBack, enabled = true, level = LEVEL.page) {
  const cb = useRef(onBack);
  const pushed = useRef(false);
  cb.current = onBack;
  useEffect(() => {
    if (!enabled) {
      if (pushed.current) { pushed.current = false; scheduleBackPop(); }
      return;
    }
    // * Reuse the entry an overlay unmounting in this same commit was about to give
    // * back, rather than popping it and immediately pushing an identical one.
    if (!claimPendingBackPop()) {
      push();
    }
    pushed.current = true;
    let alive = true;
    const handler = () => {
      pushed.current = false;
      cb.current();
      // * Still open afterwards (one step of a form, a refused close): take a new entry, or
      // * the next back would skip a level.
      setTimeout(() => { if (alive && !pushed.current) { push(); pushed.current = true; } }, 50);
    };
    // Keep one listener so cleanup pops are consumed even after the last overlay closes.
    window.addEventListener('popstate',dispatchAppBack);
    const removeBack=backStack.add(handler, level);
    return () => {
      alive = false;
      removeBack();
      // If this closed via a button/tab-switch rather than the actual back
      // gesture, the pushed history entry is still sitting there — pop it
      // ourselves so the browser history stack stays in sync with app state.
      if (pushed.current) { pushed.current = false; scheduleBackPop(); }
    };
  }, [enabled]);
}
