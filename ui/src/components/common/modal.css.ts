import { vars } from '@styles/theme.css'
import { globalStyle, keyframes, style } from '@vanilla-extract/css'

const { color, ease, radius } = vars

const rise = keyframes({ from: { opacity: 0, translate: '0 24px', scale: 0.96 } })
const appear = keyframes({ from: { opacity: 0 } })

export const modal = style({
  width: 'min(560px, calc(100vw - 32px))',
  maxHeight: 'calc(100dvh - 32px)',
  margin: 'auto',
  padding: 24,
  overflow: 'auto',
  border: 0,
  borderRadius: radius.card,
  background: color.card,
  color: color.text,
  boxShadow: `0 0 0 1px ${color.line}, ${vars.shadow.high}`,
  animation: `${rise} 0.3s ${ease.out}`,
  '::backdrop': {
    background: '#0f0a0680',
    backdropFilter: 'blur(4px)',
    animation: `${appear} 0.2s`,
  },
})
export const head = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
  marginBottom: 8,
})
globalStyle(`${head} h2`, { fontSize: vars.text.head, lineHeight: '24px', letterSpacing: 0 })
