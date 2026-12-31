export const NARROW_QUERY = '(max-width: 800px)'
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

export const canAnimate = () =>
  'animate' in Element.prototype && !window.matchMedia(REDUCED_MOTION_QUERY).matches
