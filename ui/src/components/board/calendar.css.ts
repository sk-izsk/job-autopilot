import { vars } from '@styles/theme.css'
import { globalStyle, keyframes, style } from '@vanilla-extract/css'

const { color, ease, radius } = vars

const grow = keyframes({ from: { opacity: 0, scale: '0.9 0.6' } })

export const calendar = style({
  padding: 16,
  border: 0,
  borderRadius: radius.card,
  background: color.card,
  color: color.text,
  boxShadow: `0 0 0 1px ${color.line}, ${vars.shadow.high}`,
  transformOrigin: 'top',
  selectors: { '&:popover-open': { animation: `${grow} 0.2s ${ease.out}` } },
  // Under its button. A browser that cannot do that shows it in the middle of the page.
  '@supports': {
    '(position-area: bottom span-right)': {
      margin: '8px 0',
      inset: 'auto',
      positionArea: 'bottom span-right',
      positionTryFallbacks: 'flip-block, flip-inline',
    },
  },
})
export const head = style({ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 })
globalStyle(`${head} strong`, { flex: 1, paddingLeft: 8 })
export const grid = style({ display: 'grid', gridTemplateColumns: 'repeat(7, 40px)', gap: 2 })
export const weekday = style({
  color: color.dim,
  fontSize: vars.text.small,
  textAlign: 'center',
})
export const day = style({
  position: 'relative',
  height: 36,
  padding: 0,
  border: 0,
  borderRadius: radius.field,
  background: 'none',
  cursor: 'pointer',
  selectors: {
    '&:hover:enabled': { background: color.soft },
    '&:disabled': { color: color.dim, opacity: 0.5, cursor: 'default' },
    '&[aria-current="date"]': { boxShadow: `inset 0 0 0 1px ${color.accent}` },
    '&[aria-pressed="true"]': { background: color.go, color: color.onGo, fontWeight: 700 },
  },
})
export const otherMonth = style({ color: color.dim })
// A dot under the days that have jobs.
export const hasJobs = style({
  '::after': {
    content: '',
    position: 'absolute',
    bottom: 5,
    left: 'calc(50% - 2px)',
    width: 4,
    height: 4,
    borderRadius: 4,
    background: color.accent,
  },
  selectors: { '&[aria-pressed="true"]::after': { background: color.onGo } },
})
export const foot = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginTop: 8,
  color: color.dim,
})
