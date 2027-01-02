import test from 'node:test'
import assert from 'node:assert/strict'
import { endedToday, isShowOver } from './showOver.js'
import { attendedShows } from './milestones.js'
import { recentShowsToLog } from './postShowLog.js'
import { localDay } from './showDay.js'

const at = text => new Date(`${text}:00`)
const show = extra => ({ id: 'a', artist: 'x', date: '2027-01-02', ...extra })

test('a show moves to the ones you have been to when its expected end has passed', () => {
  const c = show({ showTime: '20:00', endTime: '22:30' })
  assert.equal(isShowOver(c, at('2027-01-02T22:29')), false)
  assert.equal(isShowOver(c, at('2027-01-02T22:30')), true)
})

test('without an end time it stays until the day is over, a festival until its last day', () => {
  assert.equal(isShowOver(show(), at('2027-01-02T23:59')), false)
  assert.equal(isShowOver(show(), at('2027-01-03T00:00')), true)
  assert.equal(isShowOver(show({ endDate: '2027-01-04' }), at('2027-01-03T12:00')), false)
  assert.equal(isShowOver(show({ date: '9999-12-31' }), at('2027-01-03T12:00')), false)
})

test('an end after midnight waits for that time the next day', () => {
  const c = show({ showTime: '22:00', endTime: '01:00' })
  assert.equal(isShowOver(c, at('2027-01-03T00:30')), false)
  assert.equal(isShowOver(c, at('2027-01-03T01:00')), true)
})

test('counts include a show that ended today, but not for another day than today', () => {
  const now = at('2027-01-02T23:00'), c = show({ endTime: '22:00' })
  assert.equal(endedToday(c, '2027-01-02', now), true)
  assert.equal(endedToday(c, '2026-12-01', now), false)
  assert.equal(attendedShows([show({ endTime: '00:00', showTime: '20:00' })], '2027-01-01').length, 0)
})

test('Home offers a show to log as soon as its expected end has passed', () => {
  const ticket = show({ showTime: '20:00', endTime: '22:30' })
  const today = localDay()
  const live = { ...ticket, date: today, showTime: '00:00', endTime: '00:00' }
  assert.equal(recentShowsToLog([live])[0]?.id, 'a')
  assert.equal(recentShowsToLog([{ ...live, endTime: '' }]).length, 0)
})
