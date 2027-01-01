import { canAnimate } from '@styles/media'
import { type RefObject, useLayoutEffect } from 'react'

const SHIFT = { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
const FLIGHT = { duration: 760, easing: 'cubic-bezier(0.5, 0, 0.1, 1)' }

interface Spot {
  x: number
  y: number
  stage: string
}

// Kept while another page is open, so a job you just approved there still flies when you are back.
let last: { width: number; spots: Map<string, Spot> } | null = null

// Where you let go of a job that is about to change column.
let dropped: { id: string; rect: DOMRect } | null = null

/** The job flies from where it was let go, and not from its old column. */
export const startCardFrom = (id: string, rect: DOMRect) => {
  dropped = { id, rect }
}

/** Where an item lies in the board. Unlike its rectangle this ignores running animations. */
const getSpot = (item: HTMLElement, board: HTMLElement) => {
  let x = 0
  let y = 0

  for (
    let node: HTMLElement | null = item;
    node && node !== board;
    node = node.offsetParent as HTMLElement | null
  ) {
    x += node.offsetLeft
    y += node.offsetTop
  }

  return { x, y }
}

/** The next move of this column starts where it was let go, and not where it was picked up. */
export const startColumnFrom = (stage: string, { x, y }: DOMRect, board: Element) => {
  const { left, top } = board.getBoundingClientRect()
  const old = last?.spots.get(`column ${stage}`)

  if (!last || !old) {
    return
  }

  const moved = { x: x - left - old.x, y: y - top - old.y }

  // Its jobs were let go there too.
  for (const [key, spot] of last.spots) {
    if (spot.stage === stage) {
      last.spots.set(key, { ...spot, x: spot.x + moved.x, y: spot.y + moved.y })
    }
  }
}

const fly = (card: HTMLElement, x: number, y: number) => {
  const tilt = Math.max(-10, Math.min(10, -x / 40))
  const lifted = '0 24px 48px #0005'

  card.animate(
    [
      { transform: `translate(${x}px, ${y}px)`, zIndex: 5 },
      {
        offset: 0.45,
        transform: `translate(${x * 0.45}px, ${y * 0.45 - 28}px) rotate(${tilt}deg) scale(1.05)`,
        boxShadow: lifted,
        zIndex: 5,
      },
      { offset: 0.86, transform: 'scale(1.03, 0.94)', zIndex: 5 },
      { transform: 'none', zIndex: 5 },
    ],
    FLIGHT,
  )
  // Light runs over it once it has landed.
  card.animate(
    [
      { backgroundPosition: '150% 0', opacity: 1 },
      { backgroundPosition: '-50% 0', opacity: 1 },
    ],
    { duration: 600, delay: FLIGHT.duration - 80, easing: 'ease-out', pseudoElement: '::after' },
  )
}

/**
 * Jobs and columns move to their new place instead of jumping there, also when the program moves
 * them. A job that changes column flies over, the jobs around it make room.
 */
export const useBoardMotion = (boardRef: RefObject<HTMLElement | null>) => {
  // After every render: anything can move a job, and unchanged places cost only the measuring.
  useLayoutEffect(() => {
    const board = boardRef.current

    if (!board || !canAnimate()) {
      return
    }

    const before = last?.width === board.offsetWidth ? last.spots : null
    const spots = new Map<string, Spot>()
    last = { width: board.offsetWidth, spots }

    for (const column of board.querySelectorAll<HTMLElement>('[data-stage]')) {
      const stage = column.dataset.stage ?? ''
      const spot = { ...getSpot(column, board), stage }
      const old = before?.get(`column ${stage}`) ?? spot
      const moved = { x: old.x - spot.x, y: old.y - spot.y }
      let hasArrival = false
      spots.set(`column ${stage}`, spot)

      if (moved.x || moved.y) {
        column.animate(
          [{ transform: `translate(${moved.x}px, ${moved.y}px)` }, { transform: 'none' }],
          SHIFT,
        )
      }

      for (const card of column.querySelectorAll<HTMLElement>('[data-tilt]')) {
        // In a folded group.
        if (!card.checkVisibility()) {
          continue
        }

        const place = { ...getSpot(card, board), stage }
        const from = before?.get(card.id)
        spots.set(card.id, place)

        if (!before) {
          continue
        }

        if (!from) {
          card.animate([{ opacity: 0, transform: 'scale(0.94)' }, {}], SHIFT)
          continue
        }

        // Its column already carries it part of the way.
        const x = from.x - place.x - moved.x
        const y = from.y - place.y - moved.y

        if (from.stage !== stage) {
          hasArrival = true

          if (dropped?.id === card.id) {
            const { left, top } = board.getBoundingClientRect()
            fly(card, dropped.rect.x - left - place.x, dropped.rect.y - top - place.y)
          } else {
            fly(card, x, y)
          }

          dropped = null
        } else if (x || y) {
          card.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], SHIFT)
        }
      }

      if (hasArrival) {
        column.querySelector('h3 > span')?.animate([{}, { transform: 'scale(1.5)' }, {}], {
          duration: 420,
          delay: FLIGHT.duration - 120,
          easing: 'ease-out',
        })
      }
    }
  })
}
