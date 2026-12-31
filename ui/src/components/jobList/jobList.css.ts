import { NARROW_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const list = style({
  overflow: 'auto',
  padding: '0 8px 8px',
  borderRight: `1px solid ${color.line}`,
  '@media': {
    [NARROW_QUERY]: { borderRight: 0, borderBottom: `1px solid ${color.line}` },
  },
})
export const tools = style({
  position: 'sticky',
  top: 0,
  zIndex: 1,
  padding: '8px 0',
  background: color.ground,
})
export const dayTools = style({ display: 'flex', gap: 6, marginTop: 6 })
export const allDays = style({ flex: 'none' })
export const sendAll = style({ display: 'block', textAlign: 'center' })
export const groupTitle = style({
  margin: '6px 0 2px',
  padding: '8px 10px',
  borderRadius: 8,
  color: color.dim,
  fontSize: 13,
  fontWeight: 700,
  ':hover': { background: color.card },
})
export const job = style({
  display: 'block',
  width: '100%',
  padding: '8px 10px',
  border: 0,
  borderRadius: 8,
  background: 'none',
  textAlign: 'left',
  textDecoration: 'none',
  overflowWrap: 'anywhere',
  cursor: 'pointer',
  selectors: {
    '&:hover, &[aria-current="page"]': {
      background: color.card,
      boxShadow: `inset 0 0 0 1px ${color.line}`,
    },
  },
})
globalStyle(`${job} small`, { display: 'block', color: color.dim })
export const note = style({ padding: '0 10px', color: color.dim })
