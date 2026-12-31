import { REDUCED_MOTION_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle, keyframes, style } from '@vanilla-extract/css'

const { color, radius } = vars

const wipe = keyframes({
  from: { clipPath: 'inset(0)' },
  to: { clipPath: 'inset(0 0 0 100%)' },
})

export const handoff = style({ position: 'relative' })
export const waiting = style({ minHeight: 320 })
export const skeleton = style({
  position: 'absolute',
  zIndex: 1,
  inset: 0,
  display: 'grid',
  alignContent: 'start',
  gap: 16,
  padding: 24,
  borderRadius: radius.card,
  background: color.card,
  pointerEvents: 'none',
})
globalStyle(`${skeleton} > i`, { height: 16, borderRadius: 8, background: color.soft })
export const leaving = style({
  animation: `${wipe} 0.6s cubic-bezier(0.6, 0, 0.3, 1) both`,
  '@media': { [REDUCED_MOTION_QUERY]: { display: 'none' } },
})
