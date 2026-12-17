import { useEffect, useRef, useState } from 'react'
import { readPreview, subscribePreview } from '../lib/seasons'
import { activeSeasonIds, seasonIsOn, seasonEnabled } from '../lib/seasonState'
import { isBirthdayToday, ageOn } from '../lib/birthday'
import { festivalIds, newFestivalIds, onceKey, markSeen } from '../lib/seasonalTriggers'
import { canPlay, subscribeFunPrefs, buzz } from '../lib/funPrefs'
import { emitFun, fun } from '../lib/funBus'
import { SEASON_LINES } from '../lib/funCopy'

const TINTS = ['halloween', 'kingsday', 'sinterklaas']

// * Seasonal touches that are not drawn on the canvas: page tint, party hat, once-a-year
// * greetings and the festival-season wristbands. Everything is off when the
// * "Seasonal touches" switch, the Animations switch or Reduce Motion says so.
export function useSeasonal({ concerts, birthday, scope, ready = true }) {
  const [tick, setTick] = useState(0)
  useEffect(() => subscribeFunPrefs(() => setTick(t => t + 1)), [])
  useEffect(() => subscribePreview(() => setTick(t => t + 1)), [])

  useEffect(() => {
    const root = document.documentElement
    const preview = readPreview()
    const now = new Date()
    const on = canPlay('seasonal')
    const active = on ? activeSeasonIds(now) : []
    const tint = TINTS.find(t => active.includes(t))
    if (tint) root.dataset.season = tint; else delete root.dataset.season
    const party = on && seasonEnabled('birthday') && (preview === 'birthday' || isBirthdayToday(birthday, now))
    if (party) root.dataset.birthday = '1'; else delete root.dataset.birthday
    if (!on || !ready) return undefined
    const once = name => preview ? true : markSeen(globalThis.localStorage, scope, onceKey(name, now))
    const timer = setTimeout(() => {
      if (active.includes('newyear') && once('newyear')) { emitFun('fireworks'); emitFun('toast', { message: SEASON_LINES.newyear }) }
      if (active.includes('kingsday') && once('kingsday')) emitFun('toast', { message: SEASON_LINES.kingsday })
      if (active.includes('sinterklaas') && once('sinterklaas')) emitFun('toast', { message: SEASON_LINES.sinterklaas })
      if (party && once('birthday')) {
        const age = ageOn(birthday, now)
        fun.confetti({ count: 110 }); buzz('celebrate')
        emitFun('toast', { message: SEASON_LINES.birthday(age) })
      }
    }, 1200)
    return () => clearTimeout(timer)
  }, [birthday, scope, ready, tick])

  // Festival season: wristband confetti when a festival is added or attended.
  const known = useRef(null)
  useEffect(() => {
    if (!ready) return
    if (known.current === null) { known.current = festivalIds(concerts); return }
    const fresh = newFestivalIds(known.current, concerts)
    known.current = festivalIds(concerts)
    if (fresh.length && seasonIsOn('summer')) emitFun('wristbands')
  }, [concerts, ready])
}
