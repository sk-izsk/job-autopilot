import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const page = style({ maxWidth: 1120, margin: '0 auto' })

// A wide table scrolls by itself, so the page never does.
export const wide = style({ overflowX: 'auto', margin: '20px 0' })
export const table = style({
  width: '100%',
  borderCollapse: 'collapse',
  fontVariantNumeric: 'tabular-nums',
})
globalStyle(`${table} caption`, { marginBottom: 6, textAlign: 'left', fontWeight: 600 })
globalStyle(`${table} :is(th, td)`, {
  padding: '8px 10px',
  borderBottom: `1px solid ${color.line}`,
  textAlign: 'right',
  whiteSpace: 'nowrap',
})
globalStyle(`${table} thead th`, { color: color.dim, fontSize: vars.text.small })
globalStyle(`${table} :is(th, td):first-child`, {
  textAlign: 'left',
  whiteSpace: 'normal',
  fontWeight: 400,
})
