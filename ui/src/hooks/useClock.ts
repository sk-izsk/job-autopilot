import { getToday } from '@utils/dates'
import { useSyncExternalStore } from 'react'

const everySecond = (tell: () => void) => {
  const timer = setInterval(tell, 1000)

  return () => clearInterval(timer)
}

/** The current time, in whole seconds. */
export const useNow = () =>
  useSyncExternalStore(everySecond, () => Math.floor(Date.now() / 1000) * 1000)

/** Today's date. It changes at midnight, also while the page stays open. */
export const useToday = () => useSyncExternalStore(everySecond, getToday)
