import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const foot = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px 16px',
  marginTop: 16,
})
export const steps = style({ display: 'grid', gap: 8, margin: '16px 0', paddingLeft: 24 })
export const kbd = style({
  display: 'inline-block',
  minWidth: 28,
  padding: '2px 8px',
  border: `1px solid ${color.line}`,
  borderBottomWidth: 3,
  borderRadius: 8,
  background: color.soft,
  font: 'inherit',
  fontWeight: 700,
  textAlign: 'center',
})
export const keys = style({
  display: 'grid',
  gridTemplateColumns: 'auto 1fr',
  alignItems: 'center',
  gap: '12px 16px',
  margin: '16px 0 0',
})
globalStyle(`${keys} dd`, { margin: 0 })
