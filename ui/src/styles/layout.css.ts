import { vars } from '@styles/theme.css'
import { globalStyle, keyframes, style } from '@vanilla-extract/css'

const { color, ease, radius, text } = vars

export const row = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px 16px',
  margin: '16px 0',
})
export const dim = style({ color: color.dim })
export const warning = style({ color: color.warn })
export const hiddenText = style({
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
})

export const card = style({
  minWidth: 0,
  padding: 24,
  borderRadius: radius.card,
  background: color.card,
  boxShadow: `0 0 0 1px ${color.line}, ${vars.shadow.low}`,
  '@media': { '(max-width: 480px)': { padding: 16 } },
})

export const box = style({
  margin: '16px 0',
  padding: 16,
  borderRadius: radius.field,
  background: color.note,
  color: color.onNote,
  overflowWrap: 'anywhere',
})

export const field = style({
  display: 'block',
  width: '100%',
  minWidth: 0,
  minHeight: 44,
  padding: '8px 12px',
  border: `1px solid ${color.line}`,
  borderRadius: radius.field,
  background: color.soft,
  // Inside a date field the day, month and year get the focus, not the field. The ring stays within it, away from the text above.
  ':focus-within': { outline: `3px solid ${color.accent}`, outlineOffset: -2 },
})
globalStyle(`textarea${field}`, { minHeight: 96, resize: 'vertical' })
globalStyle(`${field}::placeholder`, { color: color.dim, opacity: 1 })

const grow = keyframes({ from: { opacity: 0, scale: '0.9 0.6' } })

// A menu that belongs to the page and grows out of its field. Other browsers show their own.
// The types do not know `base-select` yet.
globalStyle(`select${field}, select${field}::picker(select)`, {
  '@supports': { '(appearance: base-select)': { appearance: 'base-select' as 'auto' } },
})
// Its arrow is part of the content now, so it needs a place.
globalStyle(`select${field}`, { display: 'flex', alignItems: 'center', cursor: 'pointer' })
globalStyle(`select${field}::picker-icon`, { marginLeft: 'auto' })
globalStyle(`select${field}::picker(select)`, {
  margin: '4px 0',
  padding: 4,
  maxHeight: 360,
  border: `1px solid ${color.line}`,
  borderRadius: radius.field,
  background: color.card,
  boxShadow: vars.shadow.high,
  transformOrigin: 'top',
  animation: `${grow} 0.2s ${ease.out}`,
})
globalStyle(`select${field} option`, {
  minHeight: 40,
  padding: '8px 12px',
  borderRadius: 8,
  color: color.text,
  fontSize: text.body,
  whiteSpace: 'normal',
})
globalStyle(`select${field} option:is(:hover, :focus-visible)`, { background: color.soft })
globalStyle(`select${field} option:disabled`, { color: color.dim, background: 'none' })
globalStyle(`select${field} optgroup`, { color: color.dim, fontSize: text.small })

export const label = style({ display: 'block', margin: '16px 0 4px', fontWeight: 700 })

export const check = style({
  display: 'flex',
  alignItems: 'start',
  gap: 12,
  minHeight: 32,
  margin: '8px 0',
  cursor: 'pointer',
})
globalStyle(`${check} > input`, {
  flex: 'none',
  width: 20,
  height: 20,
  margin: '2px 0 0',
  accentColor: color.accent,
})

// A choice with its explanation, ticked or not.
export const pick = style({
  display: 'flex',
  alignItems: 'start',
  gap: 12,
  padding: 16,
  borderRadius: radius.field,
  background: color.soft,
  boxShadow: `inset 0 0 0 1px ${color.line}`,
  cursor: 'pointer',
  transition: 'box-shadow 0.2s, background 0.2s',
  selectors: {
    '&:has([type="radio"]:checked)': {
      background: color.card,
      boxShadow: `inset 0 0 0 2px ${color.accent}`,
    },
  },
})
globalStyle(`${pick} [type="radio"]`, {
  flex: 'none',
  width: 20,
  height: 20,
  margin: '2px 0 0',
  accentColor: color.accent,
})
globalStyle(`${pick} small`, { display: 'block', marginTop: 4, color: color.dim })
globalStyle(`${pick} small${warning}`, { color: color.warn })

// The thumb stretches while it is pressed, then slides over.
export const toggle = style({
  position: 'relative',
  flex: 'none',
  appearance: 'none',
  width: 52,
  height: 32,
  margin: 0,
  borderRadius: 32,
  background: color.dim,
  cursor: 'pointer',
  transition: 'background 0.2s',
  '::after': {
    content: '',
    position: 'absolute',
    top: 4,
    left: 4,
    width: 24,
    height: 24,
    borderRadius: 24,
    background: '#fff',
    boxShadow: '0 1px 3px #0005',
    transition: `left 0.3s ${ease.spring}, width 0.2s ${ease.out}`,
  },
  ':checked': { background: color.accent },
  selectors: {
    '&:checked::after': { left: 24 },
    '&:active::after': { width: 34 },
    '&:checked:active::after': { left: 14 },
  },
})

globalStyle(`${pick}:has(${toggle})`, { alignItems: 'center' })

// Tabs in one long pill. The mark on the chosen one slides, see useMarkGlide.ts.
export const pills = style({
  position: 'relative',
  isolation: 'isolate',
  display: 'flex',
  gap: 4,
  maxWidth: '100%',
  padding: 4,
  overflowX: 'auto',
  scrollbarWidth: 'none',
  borderRadius: radius.pill,
  background: color.soft,
  boxShadow: `inset 0 0 0 1px ${color.line}`,
})
export const pill = style({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 40,
  padding: '8px 16px',
  border: 0,
  borderRadius: radius.pill,
  background: 'none',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  ':focus-visible': { outlineOffset: -3 },
  selectors: {
    '&:is([aria-current="page"], [aria-pressed="true"])': { color: color.onGo, fontWeight: 700 },
    '&:is([aria-current="page"], [aria-pressed="true"])::after': {
      content: '',
      position: 'absolute',
      zIndex: -1,
      inset: 0,
      borderRadius: 'inherit',
      background: color.go,
    },
  },
})
