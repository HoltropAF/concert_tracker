import { useEffect, useMemo } from 'react'
import { evaluateBadges, describeKey } from '../lib/badges'
import { planCelebration, readCelebrated, writeCelebrated, BADGES_CELEBRATED_KEY } from '../lib/milestones'
import { localDay } from '../lib/showDay'
import { canPlay, getFunPrefs, buzz } from '../lib/funPrefs'
import { useFunPrefs } from './useFunPrefs'
import { fun, emitFun } from '../lib/funBus'

// * Keys unlocked during this session, so the Badges page can pop them in once.
export const freshBadgeKeys = new Set()

const installed = () => {
  try { return !!(globalThis.matchMedia?.('(display-mode: standalone)').matches || globalThis.navigator?.standalone) } catch { return false }
}

// * Badges are derived from the shows (and a few local facts) on every change. Only the
// * keys that were already celebrated are stored (per account, on this device). The first
// * time a device sees a library, what is already earned gets one calm summary instead
// * of a pile of popups.
export function useBadges({ concerts, scope, ratingMax = 5, ready = true, settings = {} }) {
  const { prefs } = useFunPrefs()
  const evaluate = shows => evaluateBadges(shows, {
    today: localDay(), ratingMax,
    venueInfo: settings.venueInfo || {}, festivalExtras: settings.festivalExtras || {}, defaultCountry: settings.defaultCountry || '', birthday: settings.birthday || null,
    flags: {
      backup: !!settings.lastExportAt, spotify: !!settings.spotifyAccessToken,
      profile: !!(settings.userName && settings.birthday), installed: installed(),
      eggVersion: prefs.eggVersion, eggKonami: prefs.eggKonami, eggLogo: prefs.eggLogo, eggEaster: prefs.eggEaster, trials: prefs.trials,
    },
  })
  const result = useMemo(() => evaluate(concerts), [concerts, ratingMax, settings.venueInfo, settings.festivalExtras, settings.defaultCountry, settings.birthday, settings.lastExportAt, settings.spotifyAccessToken, settings.userName, prefs.eggVersion, prefs.eggKonami, prefs.eggLogo, prefs.eggEaster, prefs.trials])

  useEffect(() => {
    if (!ready) return
    const storage = globalThis.localStorage
    const done = readCelebrated(storage, scope, BADGES_CELEBRATED_KEY)
    const plan = planCelebration(result.keys, done)
    if (plan.mark.length === 0 && done) return
    writeCelebrated(storage, scope, new Set([...(done || []), ...plan.mark]), BADGES_CELEBRATED_KEY)
    const wantsFun = getFunPrefs().celebrations
    if (plan.kind === 'catchup') {
      if (result.earned > 0) emitFun('toast', { message: `You already earned ${result.earned} badge${result.earned === 1 ? '' : 's'}. Find them in Stats > Badges.` })
    } else if (plan.kind === 'single') {
      freshBadgeKeys.add(plan.id)
      if (wantsFun) {
        if (canPlay('celebrations')) { fun.confetti({ count: 80 }); buzz('celebrate') }
        emitFun('toast', { message: `Badge unlocked: ${describeKey(plan.id)}` })
      }
    } else if (plan.kind === 'summary') {
      plan.mark.forEach(k => freshBadgeKeys.add(k))
      if (wantsFun) emitFun('toast', { message: `You unlocked ${plan.count} new badges. Find them in Stats > Badges.` })
    }
  }, [result, scope, ready])

  // * losesBadge: would deleting this show take a badge with it?
  return useMemo(() => ({ ...result, losesBadge: id => { const left = evaluate(concerts.filter(c => c.id !== id)).keys; return [...result.keys].some(k => !left.has(k)) } }), [result])
}
