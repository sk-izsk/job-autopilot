import { vars } from '@styles/theme.css'
import { globalStyle, keyframes, style, styleVariants } from '@vanilla-extract/css'

const { color, ease, radius } = vars

const run = keyframes({ from: { translate: '-100%' }, to: { translate: '260%' } })

export const button = style({
  position: 'relative',
  isolation: 'isolate',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  minHeight: 44,
  padding: '8px 16px',
  overflow: 'hidden',
  border: 0,
  borderRadius: radius.card,
  background: color.soft,
  boxShadow: `inset 0 0 0 1px ${color.line}`,
  textDecoration: 'none',
  cursor: 'pointer',
  transition: `scale 0.12s, translate 0.3s ${ease.spring}, background 0.2s`,
  selectors: {
    '&:hover:enabled, a&:hover': { background: color.card },
    '&:active:enabled': { scale: 0.97 },
    '&:disabled': { color: color.dim, cursor: 'default' },
    '&[aria-pressed="true"]': { boxShadow: `inset 0 0 0 2px ${color.accent}` },
    // While it works the button itself is the progress bar. Quick answers never get to show it.
    '&[aria-busy="true"]::before': {
      content: '',
      position: 'absolute',
      zIndex: -1,
      inset: 0,
      width: '40%',
      background: 'light-dark(#0003, #fff4)',
      animation: `${run} 1.1s 0.2s infinite ${ease.out} backwards`,
    },
  },
})
globalStyle(`${button} [data-magnet-label]`, {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  transition: `translate 0.3s ${ease.spring}`,
})

export const tones = styleVariants({
  plain: {},
  go: {
    padding: '12px 24px',
    background: color.go,
    boxShadow: 'none',
    color: color.onGo,
    fontWeight: 700,
    selectors: {
      '&:hover:enabled, a&:hover': { background: color.go },
      '&:disabled': { color: color.onGo },
    },
  },
  small: { minHeight: 32, padding: '4px 12px', borderRadius: 16 },
})

// An icon in the corner of a field or a text, see Copyable.tsx.
export const inside = style({
  position: 'absolute',
  top: 4,
  right: 4,
  width: 36,
  minHeight: 36,
  padding: 0,
  borderRadius: 8,
  background: 'none',
  boxShadow: 'none',
  color: color.dim,
  selectors: { '&:hover:enabled': { color: color.text } },
})
export const copyable = style({ position: 'relative' })
globalStyle(`${copyable} > :first-child`, { paddingRight: 48 })

export const hold = style({
  touchAction: 'none',
  userSelect: 'none',
  '::after': {
    content: '',
    position: 'absolute',
    zIndex: -1,
    inset: 0,
    background: color.requiredFill,
    transform: 'scaleX(0)',
    transformOrigin: 'left',
    transition: `transform 0.35s ${ease.out}`,
  },
  selectors: {
    '&[data-holding="true"]::after': {
      transform: 'none',
      transition: 'transform 0.9s linear',
    },
  },
})
export const holdTones = styleVariants({
  plain: { color: color.required },
  go: { '::after': { background: '#fff6' } },
  small: { color: color.required },
})
