import { vars } from '@styles/theme.css'
import { style, styleVariants } from '@vanilla-extract/css'

const { color } = vars

const question = style({ marginTop: 18, paddingLeft: 14, borderLeft: `3px solid ${color.line}` })

// Red is required, blue is optional, and the word says it too.
export const questions = styleVariants({
  answered: [question],
  required: [question, { borderColor: color.required }],
  optional: [question, { borderColor: color.optional }],
})
const hint = style({ display: 'block', fontSize: 14, fontWeight: 400 })
export const hints = styleVariants({
  answered: [hint, { display: 'none' }],
  required: [hint, { color: color.required }],
  optional: [hint, { color: color.optional }],
})
export const label = style({ display: 'block', marginBottom: 4, fontWeight: 550 })
export const last = style({ marginTop: 6, color: color.dim })
