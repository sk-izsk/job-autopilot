import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const drawer = style({
  position: 'fixed',
  inset: '0 0 0 auto',
  width: 'min(440px, 100vw)',
  height: '100dvh',
  maxHeight: 'none',
  margin: 0,
  padding: '0 24px 40px',
  overflow: 'auto',
  border: 0,
  borderRadius: '24px 0 0 24px',
  background: color.card,
  color: color.text,
  boxShadow: vars.shadow.high,
  translate: '100%',
  transition: `translate 0.36s ${vars.ease.out}, overlay 0.36s allow-discrete, display 0.36s allow-discrete`,
  selectors: { '&:popover-open': { translate: 'none' } },
  '@starting-style': { selectors: { '&:popover-open': { translate: '100%' } } },
  '::backdrop': { background: '#0f0a0666' },
})
export const head = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 8,
  padding: '24px 0 16px',
  background: color.card,
})
globalStyle(`${head} h2`, {
  flex: 1,
  fontSize: vars.text.head,
  lineHeight: '24px',
  letterSpacing: 0,
  // On a narrow phone the buttons go below it instead of breaking the word.
  overflowWrap: 'normal',
})
export const list = style({ display: 'grid', gap: 8, margin: 0, padding: 0, listStyle: 'none' })
export const notice = style({
  padding: 16,
  borderRadius: vars.radius.field,
  background: color.soft,
  overflowWrap: 'anywhere',
})
export const unread = style({ boxShadow: `inset 4px 0 ${color.accent}` })
export const time = style({ display: 'block', marginBottom: 4, color: color.dim })
