import { useEffect, useMemo } from 'react'
import { evaluateBadges, describeKey } from '../lib/badges'
import { planCelebration, readCelebrated, writeCelebrated, BADGES_CELEBRATED_KEY } from '../lib/milestones'
import { localDay } from './useMilestones'
import { canPlay, getFunPrefs, buzz } from '../lib/funPrefs'
import { fun, emitFun } from '../lib/funBus'

// * Keys unlocked during this session, so the Badges page can pop them in once.
export const freshBadgeKeys = new Set()

// * Badges are derived from the shows on every change. Only the keys that were already
// * celebrated are stored (per account, on this device). The first time a device sees a
// * library, what is already earned gets one calm summary instead of a pile of popups.
export function useBadges({ concerts, scope, ratingMax = 5, ready = true }) {
  const result = useMemo(() => evaluateBadges(concerts, { today: localDay(), ratingMax }), [concerts, ratingMax])

  useEffect(() => {
    if (!ready) return
    const storage = globalThis.localStorage
    const done = readCelebrated(storage, scope, BADGES_CELEBRATED_KEY)
    const plan = planCelebration(result.keys, done)
    if (plan.mark.length === 0 && done) return
    writeCelebrated(storage, scope, new Set([...(done || []), ...plan.mark]), BADGES_CELEBRATED_KEY)
    const wantsFun = getFunPrefs().celebrations
    if (plan.kind === 'catchup') {
      if (result.earned > 0) emitFun('toast', { message: `You already earned ${result.earned} badge${result.earned === 1 ? '' : 's'}. Find them in Stats.` })
    } else if (plan.kind === 'single') {
      freshBadgeKeys.add(plan.id)
      if (wantsFun) {
        if (canPlay('celebrations')) { fun.confetti({ count: 80 }); buzz('celebrate') }
        emitFun('toast', { message: `Badge unlocked: ${describeKey(plan.id)}` })
      }
    } else if (plan.kind === 'summary') {
      plan.mark.forEach(k => freshBadgeKeys.add(k))
      if (wantsFun) emitFun('toast', { message: `You unlocked ${plan.count} new badges. Find them in Stats.` })
    }
  }, [result, scope, ready])

  return result
}
