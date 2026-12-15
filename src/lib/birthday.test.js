import test from 'node:test'
import assert from 'node:assert/strict'
import { parseBirthday, isBirthdayToday, ageOn } from './birthday.js'

const d = (y, m, day) => new Date(y, m - 1, day, 9)

test('day and month are enough, the year is optional', () => {
  assert.deepEqual(parseBirthday({ month: 3, day: 9 }), { month: 3, day: 9 })
  assert.deepEqual(parseBirthday({ month: '3', day: '9', year: '1990' }), { month: 3, day: 9, year: 1990 })
  assert.deepEqual(parseBirthday({ month: 3, day: 9, year: 'abc' }), { month: 3, day: 9 })
})

test('impossible dates and junk are rejected', () => {
  for (const v of [null, undefined, 'x', {}, { month: 13, day: 1 }, { month: 2, day: 30 }, { month: 4, day: 31 }, { month: 0, day: 5 }, { month: 1, day: 0 }]) assert.equal(parseBirthday(v), null)
  assert.ok(parseBirthday({ month: 2, day: 29 }))
})

test('the party is on the day only', () => {
  const b = { month: 3, day: 9 }
  assert.equal(isBirthdayToday(b, d(2027, 3, 9)), true)
  assert.equal(isBirthdayToday(b, d(2027, 3, 8)), false)
  assert.equal(isBirthdayToday(null, d(2027, 3, 9)), false)
})

test('a 29 February birthday is celebrated on 28 February in common years', () => {
  const b = { month: 2, day: 29 }
  assert.equal(isBirthdayToday(b, d(2028, 2, 29)), true)
  assert.equal(isBirthdayToday(b, d(2028, 2, 28)), false)
  assert.equal(isBirthdayToday(b, d(2027, 2, 28)), true)
  assert.equal(isBirthdayToday(b, d(2027, 3, 1)), false)
})

test('age needs a year', () => {
  assert.equal(ageOn({ month: 3, day: 9, year: 1990 }, d(2027, 3, 9)), 37)
  assert.equal(ageOn({ month: 3, day: 9 }, d(2027, 3, 9)), null)
})
