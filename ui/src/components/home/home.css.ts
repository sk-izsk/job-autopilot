import { NARROW_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { style } from '@vanilla-extract/css'

const { color, radius } = vars

export const hero = style({
  display: 'flex',
  alignItems: 'start',
  gap: 32,
  '@media': { [NARROW_QUERY]: { gap: 16 } },
})
export const words = style({ flex: 1, minWidth: 0, maxWidth: 760 })
export const caption = style({
  width: 88,
  margin: '8px 0 0',
  textAlign: 'center',
  color: color.dim,
  fontSize: vars.text.small,
  lineHeight: '16px',
  '@media': { '(max-width: 480px)': { width: 56 } },
})

// The button you pressed turns into this, in the same place.
export const run = style({
  position: 'relative',
  isolation: 'isolate',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 'min(480px, 100%)',
  minHeight: 48,
  padding: '12px 24px',
  overflow: 'hidden',
  borderRadius: radius.card,
  background: color.note,
  color: color.onNote,
  textAlign: 'center',
  fontWeight: 700,
  boxShadow: `inset 0 0 0 1px ${color.accent}`,
})
export const runFill = style({
  position: 'absolute',
  zIndex: -1,
  inset: 0,
  background: 'light-dark(#f2a22b80, #f5a62e4d)',
  transformOrigin: 'left',
  transition: 'transform 0.6s linear',
})
