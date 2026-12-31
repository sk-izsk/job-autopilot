import { canAnimate } from '@styles/media'
import { useEffect } from 'react'

const MOST = 8
const DEGREES_PER_SPEED = 5
const REST_TIME = 90

const getAngle = (speed: number) =>
  Math.max(-MOST, Math.min(MOST, speed * DEGREES_PER_SPEED)).toFixed(1)

/**
 * A card with `data-tilt` leans the way the mouse moves over it, more when it moves faster, and
 * lies flat again when the mouse rests or leaves. The spring is a CSS transition.
 */
export const useCardTilt = () => {
  useEffect(() => {
    let card: HTMLElement | null = null
    let last = { x: 0, y: 0, at: 0 }
    let timer: ReturnType<typeof setTimeout>

    const layFlat = () => {
      clearTimeout(timer)

      if (card) {
        card.style.transform = ''
      }
    }

    const follow = ({ pointerType, target, clientX, clientY, timeStamp }: PointerEvent) => {
      if (pointerType !== 'mouse' || !canAnimate()) {
        return
      }

      const over = target instanceof Element ? target.closest<HTMLElement>('[data-tilt]') : null
      const time = Math.max(timeStamp - last.at, 1)
      // px per ms. After a rest the first move has no speed yet.
      const speed =
        time < REST_TIME
          ? { x: (clientX - last.x) / time, y: (clientY - last.y) / time }
          : { x: 0, y: 0 }

      last = { x: clientX, y: clientY, at: timeStamp }
      layFlat()
      card = over

      if (card) {
        card.style.transform = `perspective(600px) rotateX(${getAngle(-speed.y)}deg) rotateY(${getAngle(speed.x)}deg)`
        timer = setTimeout(layFlat, REST_TIME)
      }
    }

    window.addEventListener('pointermove', follow, { passive: true })

    return () => {
      window.removeEventListener('pointermove', follow)
      clearTimeout(timer)
    }
  }, [])
}
