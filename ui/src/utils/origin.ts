/** Remembers where you clicked, so the page that opens grows out of it. */
export const setOrigin = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect()
  const { style } = document.documentElement

  style.setProperty('--origin-x', `${left + width / 2}px`)
  style.setProperty('--origin-y', `${top + height / 2}px`)
}
