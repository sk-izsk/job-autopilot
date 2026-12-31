import { action } from '@components/job/job.css'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color, radius, text } = vars

export const list = style({ display: 'grid', gap: 8, margin: 0, padding: 0, listStyle: 'none' })
export const item = style({
  display: 'flex',
  alignItems: 'start',
  borderRadius: radius.field,
  background: color.card,
  boxShadow: `inset 0 0 0 1px ${color.line}`,
  overflowWrap: 'anywhere',
  selectors: { '&:has(input:checked)': { boxShadow: `inset 0 0 0 2px ${color.accent}` } },
})
// The label is larger than its box, so it is easy to hit.
export const tick = style({ flex: 'none', padding: '18px 4px 18px 16px', cursor: 'pointer' })
globalStyle(`${tick} input`, {
  display: 'block',
  width: 20,
  height: 20,
  margin: 0,
  accentColor: color.accent,
})
export const job = style({ flex: 1, minWidth: 0 })
export const summary = style({
  display: 'flex',
  alignItems: 'start',
  gap: 16,
  padding: 16,
  cursor: 'pointer',
  listStyle: 'none',
})
globalStyle(`${summary}::-webkit-details-marker`, { display: 'none' })
globalStyle(`${summary} > svg`, { flex: 'none', width: 20, height: 20, marginLeft: 'auto' })
globalStyle(`details[open] > ${summary} > svg`, { rotate: '180deg' })
globalStyle(`${summary} small`, { display: 'block', marginTop: 4, color: color.dim })
export const score = style({ flex: 'none', width: 32, fontWeight: 700, textAlign: 'right' })
export const tag = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  marginLeft: 8,
  padding: '0 8px',
  borderRadius: radius.pill,
  background: color.note,
  color: color.onNote,
  fontSize: text.small,
  lineHeight: '20px',
  fontWeight: 700,
  whiteSpace: 'nowrap',
})
export const applied = style({
  background: 'none',
  color: color.done,
  boxShadow: `inset 0 0 0 1px ${color.done}`,
})
globalStyle(`${tag} > svg`, { width: 14, height: 14 })
export const waiting = style({ display: 'grid', gap: 8, margin: '8px 0', paddingLeft: 20 })
export const more = style({ padding: '0 16px 16px 64px', fontSize: text.small })
export const posting = style({ maxHeight: 400, overflowY: 'auto' })
// In view on a long list, so you never look for the button.
export const bar = style([action, { marginTop: 16 }])
