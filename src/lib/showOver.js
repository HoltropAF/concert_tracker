// * When a show counts as one you've been to: as soon as its expected end has passed, and
// * without an end time once its last day is over.
import { localDay } from './showDay.js'

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export function isShowOver(concert, now = new Date()) {
  const day = concert?.endDate || concert?.date
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '') || day === '9999-12-31') return false
  const end = concert.endTime
  if (!TIME.test(end || '')) return day < localDay(now)
  const moment = new Date(`${day}T${end}:00`)
  // An end before the start (or in the small hours) is after midnight.
  const start = concert.showTime || concert.doorsTime
  if (TIME.test(start || '') ? end < start : end < '06:00') moment.setDate(moment.getDate() + 1)
  return now >= moment
}

// * For counts that work with a day: a show that ended earlier today counts too.
export const endedToday = (concert, today, now = new Date()) => today === localDay(now) && isShowOver(concert, now)
