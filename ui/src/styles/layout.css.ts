import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const row = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 8,
  margin: '14px 0',
})
export const dim = style({ color: color.dim })
export const warning = style({ color: color.warn })

export const box = style({
  margin: '14px 0',
  padding: '10px 14px',
  border: `1px solid ${color.warn}`,
  borderRadius: 8,
  overflowWrap: 'anywhere',
})

export const field = style({
  display: 'block',
  width: '100%',
  minWidth: 0,
  padding: '8px 10px',
  border: `1px solid ${color.line}`,
  borderRadius: 8,
  background: color.card,
  // Inside a date field the day, month and year get the focus, not the field.
  ':focus-within': { outline: `2px solid ${color.go}`, outlineOffset: 2 },
})
globalStyle(`textarea${field}`, { minHeight: 96, resize: 'vertical' })

export const label = style({ display: 'block', margin: '14px 0 4px', fontWeight: 550 })

export const check = style({ display: 'flex', alignItems: 'start', gap: 8, margin: '14px 0 4px' })

// A choice with its explanation, ticked or not.
export const pick = style({
  display: 'flex',
  alignItems: 'start',
  gap: 10,
  padding: '10px 14px',
  border: `1px solid ${color.line}`,
  borderRadius: 8,
  background: color.card,
  cursor: 'pointer',
  selectors: {
    '&:has(:checked)': { borderColor: color.go, boxShadow: `inset 0 0 0 1px ${color.go}` },
  },
})
globalStyle(`${pick} input`, { flex: 'none', margin: '4px 0 0', accentColor: color.go })
globalStyle(`${pick} small`, { display: 'block', color: color.dim })
globalStyle(`${pick} small${warning}`, { color: color.warn })
