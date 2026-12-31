import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const drawer = style({
  position: 'fixed',
  inset: '0 0 0 auto',
  width: 'min(420px, 100vw)',
  height: '100vh',
  maxHeight: 'none',
  margin: 0,
  padding: '0 20px 40px',
  overflow: 'auto',
  border: 0,
  borderLeft: `1px solid ${color.line}`,
  background: color.ground,
  color: color.text,
  boxShadow: '0 0 40px #0004',
})
export const head = style({
  position: 'sticky',
  top: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '16px 0',
  background: color.ground,
})
globalStyle(`${head} h2`, { flex: 1 })
export const list = style({ margin: 0, padding: 0, listStyle: 'none' })
export const notice = style({
  padding: '10px 0 10px 12px',
  borderLeft: '3px solid transparent',
  borderBottom: `1px solid ${color.line}`,
  overflowWrap: 'anywhere',
})
export const unread = style({ borderLeftColor: color.go })
export const time = style({ display: 'block', color: color.dim })
