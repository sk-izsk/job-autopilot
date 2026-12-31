import { PATHS } from '@routes/paths'
import { type RefObject, useLayoutEffect, useRef } from 'react'

export const getCardId = (path: string) => `card ${path}`

/**
 * A new page starts at its top, with the focus on it for the keyboard and screen readers.
 * Home is where you come back to for the next job, so it opens where you left it.
 */
export const usePageChange = (path: string, mainRef: RefObject<HTMLElement | null>) => {
  const last = useRef(path)
  const homeScroll = useRef(0)

  useLayoutEffect(() => {
    const from = last.current
    last.current = path

    if (from !== path) {
      const card = path === PATHS.home ? document.getElementById(getCardId(from)) : null

      window.scrollTo(0, path === PATHS.home ? homeScroll.current : 0)
      ;(card ?? mainRef.current)?.focus({ preventScroll: true })
    }

    if (path !== PATHS.home) {
      return
    }

    const remember = () => {
      homeScroll.current = window.scrollY
    }

    window.addEventListener('scroll', remember, { passive: true })

    return () => window.removeEventListener('scroll', remember)
  }, [path, mainRef])
}
