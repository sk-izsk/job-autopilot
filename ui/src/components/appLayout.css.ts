import { vars } from '@styles/theme.css'
import { keyframes, style } from '@vanilla-extract/css'

const pop = keyframes({ from: { opacity: 0, translate: '0 16px', scale: 0.95 } })

export const page = style({
  maxWidth: 1760,
  margin: '0 auto',
  padding: '0 24px 80px',
  '@media': { '(max-width: 480px)': { paddingInline: 16 } },
})
export const main = style({ marginTop: 32, outline: 'none' })

export const toast = style({
  position: 'fixed',
  zIndex: 3,
  right: 24,
  bottom: 24,
  maxWidth: 'min(420px, calc(100vw - 48px))',
  padding: '12px 16px',
  borderRadius: vars.radius.field,
  background: vars.color.text,
  color: vars.color.ground,
  boxShadow: vars.shadow.high,
  overflowWrap: 'anywhere',
  animation: `${pop} 0.3s ${vars.ease.spring}`,
  ':empty': { display: 'none' },
})
export const toastLink = style({
  display: 'block',
  marginTop: 8,
  color: 'inherit',
  fontWeight: 700,
})
