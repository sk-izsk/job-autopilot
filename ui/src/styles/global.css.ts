import { REDUCED_MOTION_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle } from '@vanilla-extract/css'

const { color } = vars

globalStyle(':root', { colorScheme: 'light dark' })
globalStyle('*', { boxSizing: 'border-box' })
globalStyle('[hidden]', { display: 'none !important' })
globalStyle('body', {
  margin: 0,
  font: '15px/1.5 system-ui, sans-serif',
  background: color.ground,
  color: color.text,
})
globalStyle('h1', { margin: 0, fontSize: 17 })
globalStyle('h2', { margin: 0, fontSize: 21, lineHeight: 1.25, overflowWrap: 'anywhere' })
globalStyle('h3', { margin: '28px 0 8px', fontSize: 15 })
globalStyle('a', { color: 'inherit' })
globalStyle('button, input, textarea, select', { font: 'inherit', color: 'inherit' })
globalStyle('summary', { cursor: 'pointer' })
globalStyle('fieldset', { minWidth: 0, margin: 0, padding: 0, border: 0 })
globalStyle('legend', { padding: 0, fontWeight: 600 })
globalStyle('progress', { width: '100%', height: 8, accentColor: color.go })
globalStyle('pre', {
  padding: 12,
  border: `1px solid ${color.line}`,
  borderRadius: 8,
  background: color.card,
  font: '13px/1.5 ui-monospace, monospace',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
})
globalStyle(':focus-visible', { outline: `2px solid ${color.go}`, outlineOffset: 2 })
globalStyle('*, ::before, ::after', {
  '@media': {
    [REDUCED_MOTION_QUERY]: { transition: 'none !important', animation: 'none !important' },
  },
})
