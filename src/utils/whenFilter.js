// Turns the ?when= filter into a date range for startsAt.
// Kept pure (a `now` argument) so it can be unit-tested without a database.
//
// Accepts both the API values (tonight, weekend, next7) and the labels the
// front end shows (Tonight, Weekend, Next 7 days), in any case.
export function whenRange(when, now = new Date()) {
  const key = String(when || '')
    .trim()
    .toLowerCase()
  if (!key) return null

  if (key === 'tonight') {
    const evening = new Date(now)
    evening.setHours(17, 0, 0, 0)
    const from = now > evening ? new Date(now) : evening
    const to = new Date(now)
    to.setHours(23, 59, 59, 999)
    return { $gte: from, $lte: to }
  }

  if (key === 'weekend') {
    const day = now.getDay() // 0 Sunday … 6 Saturday
    const saturday = new Date(now)
    // On Sunday the weekend already started yesterday.
    saturday.setDate(now.getDate() + (day === 0 ? -1 : (6 - day + 7) % 7))
    saturday.setHours(0, 0, 0, 0)
    const sunday = new Date(saturday)
    sunday.setDate(saturday.getDate() + 1)
    sunday.setHours(23, 59, 59, 999)
    const from = now > saturday ? new Date(now) : saturday
    return { $gte: from, $lte: sunday }
  }

  if (key === 'next7' || key === 'next 7 days') {
    const to = new Date(now)
    to.setDate(to.getDate() + 7)
    to.setHours(23, 59, 59, 999)
    return { $gte: new Date(now), $lte: to }
  }

  return null
}
