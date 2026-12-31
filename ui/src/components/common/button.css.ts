import { vars } from '@styles/theme.css'
import { style, styleVariants } from '@vanilla-extract/css'

const { color } = vars

export const button = style({
  display: 'inline-block',
  padding: '7px 14px',
  border: `1px solid ${color.line}`,
  borderRadius: 8,
  background: color.card,
  textDecoration: 'none',
  cursor: 'pointer',
  selectors: {
    '&:disabled': { opacity: 0.5, cursor: 'default' },
    '&[aria-pressed="true"]': { borderColor: color.go, boxShadow: `inset 0 0 0 1px ${color.go}` },
  },
})

export const tones = styleVariants({
  plain: {},
  go: {
    borderColor: 'transparent',
    background: color.go,
    color: color.onGo,
    fontWeight: 600,
  },
  small: { padding: '3px 10px' },
})
