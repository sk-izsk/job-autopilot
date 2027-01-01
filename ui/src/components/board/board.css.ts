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
  ':focus-within': { outline: `3px solid ${color.accent}`, outlineOffset: -2 },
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
  position: 'relative',
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  // Every column is as tall as the tallest, so a job can be let go anywhere below its title.
  alignItems: 'stretch',
  gap: 16,
  '@media': {
    '(min-width: 1101px)': {
      selectors: {
        '&:has(> :nth-child(5))': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
        // Six do not fit next to each other on a small screen, so there they make two even rows.
        '&:has(> :nth-child(6))': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
      },
    },
    '(min-width: 1400px)': {
      minHeight: '70vh',
      selectors: {
        '&:has(> :nth-child(6))': { gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' },
      },
    },
    '(max-width: 1100px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    [NARROW_QUERY]: { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
})
export const column = style({
  position: 'relative',
  padding: 8,
  transition: `scale 0.3s ${ease.spring}, box-shadow 0.2s`,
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
  cursor: 'grab',
})
globalStyle(`${column} > h3 > span`, { display: 'inline-block', marginLeft: 'auto' })
// It swells a little towards what you hold over it.
export const dropHere = style({
  scale: 1.02,
  boxShadow: `inset 0 0 0 2px ${color.accent}, ${vars.shadow.high}`,
})
export const grip = style({
  display: 'grid',
  flex: 'none',
  placeItems: 'center',
  width: 24,
  height: 32,
  padding: 0,
  border: 0,
  borderRadius: 8,
  background: 'none',
  color: color.dim,
  cursor: 'inherit',
})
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
export const slot = style({ position: 'relative', marginBottom: 8 })
export const job = style({
  position: 'relative',
  display: 'block',
  padding: '12px 16px',
  borderRadius: 14,
  background: color.card,
  boxShadow: `0 0 0 1px ${color.line}`,
  textDecoration: 'none',
  overflowWrap: 'anywhere',
  transition: `translate 0.2s ${ease.out}, box-shadow 0.2s, transform 0.3s ${ease.spring}`,
  // The light that runs over a job that just arrived, see useBoardMotion.ts.
  '::after': {
    content: '',
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    background: `linear-gradient(105deg, transparent 40%, light-dark(#f2a22b88, #ffd89a55) 50%, transparent 60%) 150% 0 / 250% 100% no-repeat`,
    opacity: 0,
    pointerEvents: 'none',
  },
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
// In the corner of a card, next to its link and not inside it. Without a mouse it always shows.
export const bin = style({
  selectors: {
    [`${slot} > &`]: {
      position: 'absolute',
      right: 6,
      bottom: 6,
      width: 32,
      minHeight: 32,
      padding: 0,
      borderRadius: 8,
      background: color.card,
      boxShadow: 'none',
    },
  },
  '@media': {
    '(hover: hover)': {
      opacity: 0,
      selectors: { [`${slot}:hover > &, &:focus-visible`]: { opacity: 1 } },
    },
  },
})
globalStyle(`${slot} ${jobNote}`, { paddingRight: 24 })
export const score = style({ color: color.text, fontWeight: 700 })
export const otherDays = style({ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 })
