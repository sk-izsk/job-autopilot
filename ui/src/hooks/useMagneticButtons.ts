import { canAnimate } from '@styles/media'
import { useEffect } from 'react'

const REACH = 40
const PULL = 0.12
const LABEL_PULL = 0.06

/**
 * Buttons with `data-magnet` lean towards a mouse that comes near. The text inside
 * (`data-magnet-label`) leans a little more. The spring back is a CSS transition.
 */
export const useMagneticButtons = () => {
  useEffect(() => {
    const follow = ({ pointerType, clientX, clientY }: PointerEvent) => {
      if (pointerType !== 'mouse' || !canAnimate()) {
        return
      }

      for (const button of document.querySelectorAll<HTMLElement>('[data-magnet]')) {
        const { left, top, width, height } = button.getBoundingClientRect()
        const x = clientX - left - width / 2
        const y = clientY - top - height / 2
        const isNear =
          !button.matches(':disabled') &&
          Math.abs(x) < width / 2 + REACH &&
          Math.abs(y) < height / 2 + REACH
        const getLean = (pull: number) => (isNear ? `${x * pull}px ${y * pull}px` : '')
        const text = button.querySelector<HTMLElement>('[data-magnet-label]')

        button.style.translate = getLean(PULL)

        if (text) {
          text.style.translate = getLean(LABEL_PULL)
        }
      }
    }

    window.addEventListener('pointermove', follow, { passive: true })

    return () => window.removeEventListener('pointermove', follow)
  }, [])
}
