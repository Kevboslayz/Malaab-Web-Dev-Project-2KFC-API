import { test } from 'node:test'
import assert from 'node:assert/strict'
import { whenRange } from '../src/utils/whenFilter.js'

const monday = new Date(2026, 11, 14, 8, 50) // Mon 14 Dec 2026, 08:50

test('tonight is today from 17:00 to midnight', () => {
  const range = whenRange('Tonight', monday)
  assert.equal(range.$gte.getHours(), 17)
  assert.equal(range.$lte.getDate(), 14)
  assert.equal(range.$lte.getHours(), 23)
})

test('tonight never starts in the past', () => {
  const late = new Date(2026, 11, 14, 21, 0)
  const range = whenRange('tonight', late)
  assert.equal(range.$gte.getTime(), late.getTime())
})

test('weekend is the coming Saturday and Sunday, not the next 7 days', () => {
  const range = whenRange('Weekend', monday)
  assert.equal(range.$gte.getDay(), 6) // Saturday 19 Dec
  assert.equal(range.$gte.getDate(), 19)
  assert.equal(range.$lte.getDay(), 0) // Sunday 20 Dec
  assert.equal(range.$lte.getDate(), 20)
})

test('weekend on a Sunday starts now, not next Saturday', () => {
  const sunday = new Date(2026, 11, 20, 12, 0)
  const range = whenRange('weekend', sunday)
  assert.equal(range.$gte.getTime(), sunday.getTime())
  assert.equal(range.$lte.getDate(), 20)
})

test('next7 spans seven days from now', () => {
  const range = whenRange('Next 7 days', monday)
  assert.equal(range.$gte.getTime(), monday.getTime())
  assert.equal(range.$lte.getDate(), 21) // midnight 21 Dec rounds to 23:59 on the 21st
})

test('unknown or empty values do not filter', () => {
  assert.equal(whenRange(''), null)
  assert.equal(whenRange('someday'), null)
  assert.equal(whenRange(undefined), null)
})
