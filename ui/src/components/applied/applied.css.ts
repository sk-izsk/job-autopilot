import { table } from '@components/usage/usage.css'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const applied = style({})
globalStyle(`${table}${applied} :is(th, td)`, { textAlign: 'left' })
globalStyle(`${table}${applied} tbody :is(th, td):nth-child(-n + 2)`, {
  minWidth: 140,
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
})
globalStyle(`${table}${applied} small`, { display: 'block', color: color.dim })
globalStyle(`${table}${applied} select`, { width: 210 })

export const sort = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  minHeight: 32,
  padding: 0,
  border: 0,
  background: 'none',
  color: 'inherit',
  font: 'inherit',
  cursor: 'pointer',
})
globalStyle(`${sort} svg`, { width: 14, height: 14 })
export const files = style({ display: 'flex', gap: 8 })
// More than one class, so it wins from the full width of a field.
export const filter = style({ selectors: { 'select&': { width: 'auto', maxWidth: '100%' } } })
