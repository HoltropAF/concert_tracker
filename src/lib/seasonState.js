// * Which seasonal touches are on right now: the season's own window (or a preview) AND
// * the master "Seasonal touches" switch AND this season's own switch AND no Reduce Motion.
import { activeSeasons, readPreview } from './seasons.js'
import { canPlay, getFunPrefs } from './funPrefs.js'

export const seasonEnabled = id => canPlay('seasonal') && !getFunPrefs().mutedSeasons.includes(id)
export const activeSeasonIds = (date = new Date()) => activeSeasons(date, readPreview()).filter(seasonEnabled)
export const seasonIsOn = (id, date) => activeSeasonIds(date).includes(id)
