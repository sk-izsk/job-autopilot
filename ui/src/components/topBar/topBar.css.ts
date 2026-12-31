import { button } from '@components/common/button.css'
import { NARROW_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color, radius, text } = vars

export const topBar = style({
  position: 'sticky',
  zIndex: 2,
  top: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px 16px',
  margin: '0 -24px',
  padding: '16px 24px',
  borderRadius: '0 0 24px 24px',
  background: color.glass,
  backdropFilter: 'blur(20px) saturate(1.4)',
  boxShadow: `inset 0 -1px ${color.shine}, 0 1px ${color.line}, ${vars.shadow.low}`,
  // On a phone it would cover a third of the screen.
  '@media': {
    [NARROW_QUERY]: { position: 'static', backdropFilter: 'none' },
    '(max-width: 480px)': { margin: '0 -16px', padding: 16 },
  },
})
export const tools = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'start',
  gap: 8,
  marginLeft: 'auto',
  '@media': { [NARROW_QUERY]: { marginLeft: 0 } },
})
export const status = style({ flex: '1 1 100%', color: color.dim, fontSize: text.small })
export const mode = style({
  display: 'inline-block',
  marginRight: 8,
  padding: '4px 12px',
  borderRadius: radius.pill,
  background: color.note,
  color: color.onNote,
  fontWeight: 700,
  boxShadow: 'inset 0 0 0 1px currentColor',
  // The header scrolls away on a phone, but whether something is really sent must stay visible.
  '@media': {
    [NARROW_QUERY]: {
      position: 'fixed',
      zIndex: 3,
      top: 8,
      left: 16,
      right: 16,
      margin: 0,
      textAlign: 'center',
    },
  },
})
globalStyle(`${topBar}:has(${mode})`, { '@media': { [NARROW_QUERY]: { paddingTop: 72 } } })
export const iconOnly = style({ width: 44, padding: 0 })
// Where the bar would need another row for them, the words are enough.
globalStyle(`${tools} ${button}:not(${iconOnly}) svg`, {
  '@media': { '(max-width: 1400px)': { display: 'none' } },
})
export const unread = style({ boxShadow: `inset 0 0 0 2px ${color.accent}`, fontWeight: 700 })

export const linkForm = style({ display: 'flex', alignItems: 'start', gap: 8 })
export const linkField = style({
  width: 160,
  maxHeight: 160,
  borderRadius: radius.card,
  fieldSizing: 'content',
  overflowWrap: 'anywhere',
  transition: `width 0.36s ${vars.ease.out}`,
  selectors: { '&:focus, &:not(:placeholder-shown)': { width: 'min(340px, 60vw)' } },
})
globalStyle(`textarea${linkField}`, { minHeight: 44, resize: 'none' })

export const work = style({ flexBasis: '100%', display: 'grid', gap: 4 })
export const workText = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '4px 16px',
})
export const percent = style({ marginRight: 8, fontSize: text.head })
