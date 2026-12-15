// * Optional birthday kept in the profile settings: day and month are enough, the
// * year is optional. The value is { month, day, year? } or null.
export function parseBirthday(value) {
  if (!value || typeof value !== 'object') return null
  const month = Number(value.month), day = Number(value.day)
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) return null
  const longest = new Date(2024, month, 0).getDate() // 2024 is a leap year, so 29 Feb is allowed
  if (day > longest) return null
  const year = Number(value.year)
  const out = { month, day }
  if (Number.isInteger(year) && year >= 1900 && year <= 2100) out.year = year
  return out
}

const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

// * 29 Feb birthdays are celebrated on 28 Feb in years without a leap day.
export function isBirthdayToday(value, date = new Date()) {
  const b = parseBirthday(value)
  if (!b) return false
  if (b.month === 2 && b.day === 29 && !isLeap(date.getFullYear())) return date.getMonth() === 1 && date.getDate() === 28
  return date.getMonth() + 1 === b.month && date.getDate() === b.day
}

export function ageOn(value, date = new Date()) {
  const b = parseBirthday(value)
  return b && b.year ? date.getFullYear() - b.year : null
}
