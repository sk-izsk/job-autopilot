import { addDays, addMonths, getMonthDays } from '@utils/dates'
import { expect, it } from 'vitest'

it('counts days over the end of a year and over a clock change', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2026-03-07', 2)).toBe('2026-03-09')
  expect(addDays('2026-11-02', -2)).toBe('2026-10-31')
})

it('stays inside a shorter month', () => {
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
  expect(addMonths('2028-02-29', -12)).toBe('2027-02-28')
  expect(addMonths('2026-12-30', 1)).toBe('2027-01-30')
})

it('shows six whole weeks from Sunday', () => {
  const days = getMonthDays('2026-12-30')

  expect(days).toHaveLength(42)
  expect([days[0], days[41]]).toEqual(['2026-11-29', '2027-01-09'])
  expect(new Set(days).size).toBe(42)
})
