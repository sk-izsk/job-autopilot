// en-CA writes a day as 2026-12-30, the way the program does.
export const getToday = () => new Date().toLocaleDateString('en-CA')

export const formatDay = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString('en-CA', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })

export const formatShortDate = (date: string) =>
  new Date(date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

/** The program saves times in UTC, without saying so. */
export const formatNoticeTime = (at: string) =>
  new Date(`${at.replace(' ', 'T')}Z`).toLocaleString('en-CA', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

export const formatDuration = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

// Noon, because a day can start an hour early or late when the clocks change.
const toDate = (day: string) => new Date(`${day}T12:00`)
const toDay = (date: Date) => date.toLocaleDateString('en-CA')

export const addDays = (day: string, count: number) => {
  const date = toDate(day)
  date.setDate(date.getDate() + count)

  return toDay(date)
}

/** The same day in another month, or its last day when that month is shorter. */
export const addMonths = (day: string, count: number) => {
  const date = toDate(day)
  const dayOfMonth = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + count)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(dayOfMonth, lastDay))

  return toDay(date)
}

/** Six whole weeks from Sunday, with the month of this day in them. */
export const getMonthDays = (day: string) => {
  const first = `${day.slice(0, 8)}01`
  const start = addDays(first, -toDate(first).getDay())

  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export const formatMonth = (day: string) =>
  toDate(day).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })

export const formatLongDay = (day: string) =>
  toDate(day).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })
