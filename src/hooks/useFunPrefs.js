import { useEffect, useState } from 'react'
import { getFunPrefs, subscribeFunPrefs, systemPrefersReducedMotion, effectAllowed } from '../lib/funPrefs'

// * The current "Fun & motion" switches, plus whether motion is reduced right now
// * (system Reduce Motion or the in-app Animations switch).
export function useFunPrefs() {
  const [prefs, setPrefs] = useState(getFunPrefs)
  useEffect(() => subscribeFunPrefs(setPrefs), [])
  const reduced = !effectAllowed('animations', prefs, systemPrefersReducedMotion())
  return { prefs, reduced }
}
