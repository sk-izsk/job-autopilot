import { playSound } from '@utils/sounds'
import { useEffect } from 'react'

// A held button has its own sound, when it is done.
const PRESSABLE = 'button:not([data-holding]), a, summary, [type="checkbox"], [type="radio"]'

/** A soft tap for everything you press, also with the keyboard. */
export const useTapSound = () => {
  useEffect(() => {
    const tap = ({ target }: MouseEvent) => {
      if (target instanceof Element && target.closest(PRESSABLE)) {
        playSound('tap')
      }
    }

    document.addEventListener('click', tap)

    return () => document.removeEventListener('click', tap)
  }, [])
}
