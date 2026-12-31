import { canAnimate } from '@styles/media'

const MOST_TILT = 14
const DEGREES_PER_SPEED = 9
// How quickly the copy catches up with the mouse, and its tilt with the speed. Per ms.
const FOLLOW = 0.022
const SWING = 0.012

const empty = new Image()
empty.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

let release: ((isLanded: boolean) => DOMRect) | null = null

/**
 * The browser drags a still picture. This drags a copy that trails the mouse and swings with its
 * speed, and springs back when you let go over nothing. Without motion the still picture stays.
 */
export const liftGhost = (
  source: HTMLElement,
  {
    dataTransfer,
    clientX,
    clientY,
  }: Pick<DragEvent, 'clientX' | 'clientY'> & {
    dataTransfer: DataTransfer
  },
) => {
  release?.(true)

  if (!canAnimate()) {
    dataTransfer.setDragImage(source, 24, 24)
    return
  }

  dataTransfer.setDragImage(empty, 0, 0)
  const { left, top, width, height } = source.getBoundingClientRect()
  const ghost = source.cloneNode(true) as HTMLElement
  const grab = { x: clientX - left, y: clientY - top }
  const target = { x: left, y: top }
  const now = { x: left, y: top, tilt: 0 }
  let last = performance.now()
  let frame = 0

  // Two elements with one id would confuse the page.
  ghost.removeAttribute('id')
  ghost.inert = true
  ghost.style.cssText = `position:fixed;left:0;top:0;z-index:50;width:${width}px;height:${height}px;margin:0;pointer-events:none;transition:none;transform-origin:${grab.x}px ${grab.y}px;box-shadow:0 24px 48px #0005`
  document.body.append(ghost)
  source.style.opacity = '0.3'

  const place = () =>
    `translate(${now.x}px, ${now.y}px) rotate(${now.tilt.toFixed(2)}deg) scale(1.03)`
  const step = (time: number) => {
    const passed = Math.min(Math.max(time - last, 1), 40)
    const before = now.x
    const follow = 1 - Math.exp(-FOLLOW * passed)
    last = time
    now.x += (target.x - now.x) * follow
    now.y += (target.y - now.y) * follow
    const swing = ((now.x - before) / passed) * DEGREES_PER_SPEED
    now.tilt +=
      (Math.max(-MOST_TILT, Math.min(MOST_TILT, swing)) - now.tilt) *
      (1 - Math.exp(-SWING * passed))
    ghost.style.transform = place()
    frame = requestAnimationFrame(step)
  }
  const move = (event: DragEvent) => {
    // Letting go anywhere ends the drag at once. macOS otherwise waits for the picture to fly back.
    event.preventDefault()
    target.x = event.clientX - grab.x
    target.y = event.clientY - grab.y
  }
  const drop = (event: DragEvent) => event.preventDefault()

  frame = requestAnimationFrame(step)
  document.addEventListener('dragover', move)
  document.addEventListener('drop', drop)

  release = (isLanded) => {
    release = null
    cancelAnimationFrame(frame)
    document.removeEventListener('dragover', move)
    document.removeEventListener('drop', drop)
    const rect = new DOMRect(now.x, now.y, width, height)

    if (isLanded) {
      source.style.opacity = ''
      ghost.remove()
      return rect
    }

    // The page may have scrolled or changed under the drag.
    const home = source.isConnected ? source.getBoundingClientRect() : rect
    const flight = ghost.animate(
      [{ transform: place() }, { transform: `translate(${home.x}px, ${home.y}px)` }],
      { duration: 420, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)', fill: 'forwards' },
    )
    flight.onfinish = () => {
      source.style.opacity = ''
      ghost.remove()
    }

    return rect
  }
}

/** Ends the drag. Landed: gives the place the copy was let go. Otherwise it springs home. */
export const dropGhost = (isLanded: boolean) => release?.(isLanded)
