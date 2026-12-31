import { NARROW_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color, ease, radius, text } = vars

export const tools = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px 16px',
  margin: '40px 0 16px',
})
export const date = style({ width: 'auto' })
export const sendAll = style({ marginLeft: 'auto' })

// Only a round button until you use it or something is in it.
export const search = style({
  position: 'relative',
  display: 'flex',
  width: 48,
  height: 44,
  overflow: 'hidden',
  borderRadius: radius.pill,
  background: color.soft,
  boxShadow: `inset 0 0 0 1px ${color.line}`,
  cursor: 'pointer',
  transition: `width 0.36s ${ease.out}`,
  ':focus-within': { outline: `3px solid ${color.accent}`, outlineOffset: 2 },
  selectors: {
    '&:focus-within, &:has(input:not(:placeholder-shown))': { width: 'min(320px, 100%)' },
  },
})
globalStyle(`${search} svg`, { flex: 'none', width: 20, height: 20, margin: '12px 14px' })
globalStyle(`${search} input`, {
  flex: 1,
  width: 0,
  minWidth: 0,
  padding: '0 16px 0 0',
  border: 0,
  outline: 0,
  background: 'none',
})
globalStyle(`${search} input::placeholder`, { color: color.dim, opacity: 1 })

export const board = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  alignItems: 'start',
  gap: 16,
  '@media': {
    '(max-width: 1100px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    [NARROW_QUERY]: { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
})
export const column = style({
  padding: 8,
  borderRadius: radius.card,
  background: color.soft,
  boxShadow: `inset 0 0 0 1px ${color.line}`,
})
globalStyle(`${column} > h3`, {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  margin: 0,
  padding: 8,
})
globalStyle(`${column} > h3 > span`, { marginLeft: 'auto' })
export const empty = style({ margin: 0, padding: 8, color: color.dim, fontSize: text.small })
export const groupTitle = style({
  minHeight: 32,
  padding: 8,
  borderRadius: 8,
  color: color.dim,
  fontSize: text.small,
  lineHeight: '16px',
  fontWeight: 700,
  ':hover': { background: color.card },
})
export const job = style({
  display: 'block',
  marginBottom: 8,
  padding: '12px 16px',
  borderRadius: 14,
  background: color.card,
  boxShadow: `0 0 0 1px ${color.line}`,
  textDecoration: 'none',
  overflowWrap: 'anywhere',
  transition: `translate 0.2s ${ease.out}, box-shadow 0.2s, transform 0.3s ${ease.spring}`,
  ':hover': { translate: '0 -2px', boxShadow: `0 0 0 1px ${color.accent}, ${vars.shadow.low}` },
})
// A very long title does not push the other jobs away. The job page has all of it.
export const jobTitle = style({
  display: '-webkit-box',
  overflow: 'hidden',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 3,
  fontWeight: 700,
})
export const jobNote = style({ display: 'block', marginTop: 4, color: color.dim })
export const score = style({ color: color.text, fontWeight: 700 })
export const otherDays = style({ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 })
