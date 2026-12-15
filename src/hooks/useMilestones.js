import { useEffect } from 'react'
import { reachedMilestones, planCelebration, readCelebrated, writeCelebrated, milestoneLabel } from '../lib/milestones'
import { canPlay, getFunPrefs, buzz } from '../lib/funPrefs'
import { fun, emitFun } from '../lib/funBus'
import { CELEBRATION_LINES } from '../lib/funCopy'

export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

// * Confetti for milestones (1st, 10th, 25th, 50th, 100th show, every 50th after, first
// * festival, first perfect rating). Each fires once per account on this device. Only
// * the "already celebrated" ids are stored; the progress itself comes from the shows.
export function useMilestones({ concerts, scope, ratingMax = 5, ready = true }) {
  useEffect(() => {
    if (!ready) return
    const storage = globalThis.localStorage
    const reached = reachedMilestones(concerts, { today: localDay(), ratingMax })
    const done = readCelebrated(storage, scope)
    const plan = planCelebration(reached, done)
    if (plan.mark.length === 0 && done) return
    writeCelebrated(storage, scope, new Set([...(done || []), ...plan.mark]))
    if (!getFunPrefs().celebrations) return
    if (plan.kind === 'single') {
      if (canPlay('celebrations')) { fun.confetti({ count: 90 }); buzz('celebrate') }
      emitFun('toast', { message: CELEBRATION_LINES.single(milestoneLabel(plan.id)) })
    } else if (plan.kind === 'summary') {
      emitFun('toast', { message: CELEBRATION_LINES.summary(plan.count) })
    }
  }, [concerts, scope, ratingMax, ready])
}
