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
