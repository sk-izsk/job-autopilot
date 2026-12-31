import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const topBar = style({
  gridColumn: '1 / -1',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 12,
  padding: '12px 20px',
  borderBottom: `1px solid ${color.line}`,
  background: color.card,
})
export const status = style({ flex: 1, minWidth: 'min(100%, 300px)', color: color.dim })
export const unread = style({ borderColor: color.go, fontWeight: 600 })

export const linkForm = style({ display: 'flex', alignItems: 'start', gap: 6 })
export const linkField = style({
  width: 170,
  maxHeight: 160,
  resize: 'none',
  fieldSizing: 'content',
  overflowWrap: 'anywhere',
  selectors: { '&:focus, &:not(:placeholder-shown)': { width: 'min(340px, 60vw)' } },
})
globalStyle(`textarea${linkField}`, { minHeight: 0, resize: 'none' })

export const work = style({ flexBasis: '100%', display: 'grid', gap: 6 })
export const workText = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '4px 16px',
})
export const percent = style({ marginRight: 8, fontSize: 22 })
