import { NARROW_QUERY, REDUCED_MOTION_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle } from '@vanilla-extract/css'

const { color, text } = vars

globalStyle(':root', {
  colorScheme: 'light dark',
  // The bars at the top and bottom must not cover the field that gets the focus.
  scrollPadding: '180px 0 120px',
  '@media': { [NARROW_QUERY]: { scrollPaddingTop: 16 } },
})
globalStyle('*', { boxSizing: 'border-box' })
globalStyle('[hidden]', { display: 'none !important' })
globalStyle('body', {
  margin: 0,
  minHeight: '100vh',
  font: `500 ${text.body}/24px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`,
  color: color.text,
  // Warm light from above, that stays while the page scrolls.
  background: `radial-gradient(60vw 480px at 12% -120px, light-dark(#ffd89a99, #7a430f66), transparent), radial-gradient(50vw 420px at 92% -80px, light-dark(#f7b98c80, #5b2a1666), transparent), ${color.ground}`,
  backgroundAttachment: 'fixed',
})
globalStyle('h1, h2, h3', { margin: 0, textWrap: 'balance', overflowWrap: 'anywhere' })
globalStyle('h1', { fontSize: text.head, lineHeight: '24px' })
globalStyle('h2', {
  fontSize: text.title,
  lineHeight: '48px',
  letterSpacing: '-0.02em',
  '@media': { [NARROW_QUERY]: { fontSize: 32, lineHeight: '40px' } },
})
globalStyle('h3', { marginBottom: 8, fontSize: text.head, lineHeight: '24px' })
globalStyle('p', { margin: '8px 0' })
globalStyle('small', { fontSize: text.small, lineHeight: '16px' })
globalStyle('a', { color: 'inherit', textUnderlineOffset: 3 })
globalStyle('button, input, textarea, select', { font: 'inherit', color: 'inherit' })
globalStyle(':is(button, a):not([aria-label]) > svg, [data-magnet-label] > svg', {
  // On a phone the words need the room.
  '@media': { '(max-width: 480px)': { display: 'none' } },
})
globalStyle('svg', { flex: 'none', width: 18, height: 18 })
globalStyle('summary', { cursor: 'pointer' })
globalStyle('fieldset', { minWidth: 0, margin: 0, padding: 0, border: 0 })
globalStyle('legend', { padding: 0, fontWeight: 700 })
globalStyle('progress', { width: '100%', height: 8, accentColor: color.accent })
globalStyle('pre', {
  margin: '8px 0',
  padding: 16,
  borderRadius: vars.radius.field,
  background: color.soft,
  font: 'inherit',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
})
globalStyle(':focus-visible', { outline: `3px solid ${color.accent}`, outlineOffset: 2 })
globalStyle('*, ::before, ::after', {
  '@media': {
    [REDUCED_MOTION_QUERY]: { transition: 'none !important', animation: 'none !important' },
  },
})
