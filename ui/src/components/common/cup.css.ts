import { vars } from '@styles/theme.css'
import { keyframes, style } from '@vanilla-extract/css'

const { color, ease } = vars

const WAVE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 8'%3E%3Cpath d='M0 4Q12-3 24 4T48 4V8H0Z'/%3E%3C/svg%3E") 0 0 / 48px 8px`
const wave = keyframes({ to: { translate: '48px' } })

export const cup = style({
  position: 'relative',
  flex: 'none',
  width: 88,
  height: 112,
  clipPath: 'polygon(0 0, 100% 0, 86% 100%, 14% 100%)',
  background: color.line,
  '@media': { '(max-width: 480px)': { width: 56, height: 72 } },
})
export const coffee = style({
  position: 'absolute',
  inset: 0,
  background: color.coffee,
  transition: `translate 0.9s ${ease.spring}`,
  '::before': {
    content: '',
    position: 'absolute',
    top: -7,
    left: '-100%',
    width: '300%',
    height: 8,
    background: color.coffee,
    mask: WAVE,
  },
})
// It only moves while something runs.
export const moving = style({ '::before': { animation: `${wave} 2.4s linear infinite` } })
