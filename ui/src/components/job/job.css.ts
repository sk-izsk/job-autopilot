import { row } from '@styles/layout.css'
import { vars } from '@styles/theme.css'
import { globalStyle, keyframes, style, styleVariants } from '@vanilla-extract/css'

const { color, ease, radius, text } = vars

const grow = keyframes({ from: { opacity: 0, scale: 0.7 } })

export const nav = style({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: 8,
  maxWidth: 1120,
  margin: '0 auto 16px',
})

// Grows out of the card you clicked, see origin.ts. The nearest edge of the page is close enough.
export const sheet = style({
  maxWidth: 1120,
  margin: '0 auto',
  transformOrigin: 'var(--origin-x, 50%) var(--origin-y, 0)',
  animation: `${grow} 0.38s ${ease.out}`,
})
export const head = style({ display: 'flex', alignItems: 'start', gap: 24 })
globalStyle(`${head} > div:first-child`, { flex: 1, minWidth: 0 })
export const score = style({
  flex: 'none',
  display: 'grid',
  justifyItems: 'center',
  padding: '8px 16px',
  borderRadius: radius.field,
  background: color.soft,
  fontSize: text.head,
  fontWeight: 700,
})
globalStyle(`${score} small`, { color: color.dim, fontWeight: 500 })

export const columns = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'start',
  gap: '0 48px',
  marginTop: 24,
})
// What you do is on the left and what you may want to read on the right. One of them can be empty.
globalStyle(`${columns} > div`, { flex: '1 1 320px', minWidth: 0 })
globalStyle(`${columns} > div:first-child`, { flexGrow: 1.4 })
globalStyle(`${columns} > div:empty`, { display: 'none' })
globalStyle(`${columns} > div > *`, { marginBottom: 32 })
export const last = style({ marginTop: 8, color: color.dim, fontSize: text.small })
// Numbered steps with their buttons in line, far enough apart to hit the right one.
export const steps = style({
  display: 'grid',
  gap: 16,
  margin: '16px 0',
  padding: 0,
  listStyle: 'none',
  counterReset: 'step',
})
globalStyle(`${steps} > li`, {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px 12px',
  position: 'relative',
  minHeight: 28,
  paddingLeft: 40,
  counterIncrement: 'step',
})
globalStyle(`${steps} > li::before`, {
  content: 'counter(step)',
  position: 'absolute',
  left: 0,
  top: 0,
  display: 'grid',
  placeItems: 'center',
  width: 28,
  height: 28,
  borderRadius: radius.pill,
  background: color.card,
  fontSize: text.small,
  fontWeight: 700,
})
globalStyle(`${steps} > li:has(button)::before`, { top: 8 })
export const paste = style({ paddingTop: 16, borderTop: `1px solid ${color.line}` })
globalStyle(`${paste} textarea`, { overflowWrap: 'anywhere' })
globalStyle(`${paste} ${row}`, { margin: '12px 0 0' })
// The resume and the letter side by side. A letter that is only text takes the whole width.
export const documents = style({ display: 'flex', flexWrap: 'wrap', gap: '16px 40px' })
globalStyle(`${documents} ${row}`, { margin: 0 })
globalStyle(`${documents} > div:has(pre)`, { flexBasis: '100%' })
export const lineUp = style({ display: 'grid', gap: 8 })

const question = style({
  marginTop: 24,
  paddingLeft: 16,
  borderLeft: `4px solid ${color.line}`,
  transition: 'border-color 0.25s',
})

// Red is required, blue is optional, and the word says it too.
export const questions = styleVariants({
  answered: [question],
  required: [question, { borderColor: color.required }],
  optional: [question, { borderColor: color.optional }],
})
const hint = style({ display: 'block', fontSize: text.small, lineHeight: '16px', fontWeight: 500 })
export const hints = styleVariants({
  answered: [hint, { display: 'none' }],
  required: [hint, { color: color.required }],
  optional: [hint, { color: color.optional }],
})
export const label = style({ display: 'block', marginBottom: 8, fontWeight: 700 })
export const star = style({ marginLeft: 2, color: color.required, fontWeight: 700 })
export const help = style({
  marginBottom: 8,
  color: color.dim,
  fontSize: text.small,
  whiteSpace: 'pre-line',
})

// Stays in view on a long form, so you never look for the button.
export const action = style({
  position: 'sticky',
  zIndex: 1,
  bottom: 16,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px 16px',
  padding: 16,
  borderRadius: radius.card,
  background: color.glass,
  backdropFilter: 'blur(16px)',
  boxShadow: `inset 0 0 0 1px ${color.line}, ${vars.shadow.high}`,
})
globalStyle(`${action} > span`, { flex: '1 1 200px', fontSize: text.small, lineHeight: '16px' })
export const footer = style({ marginTop: 8, paddingTop: 16, borderTop: `1px solid ${color.line}` })
