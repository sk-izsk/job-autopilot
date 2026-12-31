import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const settings = style({ display: 'grid', gap: 20, maxWidth: 880, margin: '8px auto 0' })
export const head = style({
  position: 'sticky',
  zIndex: 2,
  top: -24,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '10px 0',
  background: color.ground,
})
export const saving = style({ display: 'flex', alignItems: 'center', gap: 14 })

export const card = style({
  minWidth: 0,
  padding: '20px 22px',
  border: `1px solid ${color.line}`,
  borderRadius: 12,
  background: color.card,
})
globalStyle(`${card} h3`, { margin: 0, fontSize: 17 })
export const cardNote = style({ margin: '2px 0 14px', color: color.dim })

export const option = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(170px, 230px) minmax(0, 1fr)',
  alignItems: 'start',
  gap: '6px 24px',
  padding: '16px 0',
  borderTop: `1px solid ${color.line}`,
  ':last-child': { paddingBottom: 0 },
  '@media': { '(max-width: 1000px)': { gridTemplateColumns: 'minmax(0, 1fr)' } },
})
export const optionNote = style({ display: 'block', color: color.dim })
export const picks = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
globalStyle(`${picks} > p`, { flexBasis: '100%', margin: 0 })
globalStyle(`${option} label:has(> input)`, { background: color.ground })
export const number = style({ width: 92 })

export const chooser = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(130px, 1fr) minmax(0, 2fr) minmax(100px, 0.8fr)',
  gap: 8,
  '@media': { '(max-width: 620px)': { gridTemplateColumns: 'minmax(0, 1fr)' } },
})
export const choice = style({
  display: 'grid',
  alignContent: 'start',
  gap: 3,
  color: color.dim,
  fontSize: 13,
})
globalStyle(`${choice} select, ${choice} input`, {
  background: color.ground,
  color: color.text,
  fontSize: 15,
})
export const hint = style({ gridColumn: '1 / -1', color: color.dim })
export const share = style({ display: 'block', marginTop: 8, fontSize: 13 })
globalStyle(`${share} progress`, { display: 'block', height: 5, marginTop: 4 })
export const backup = style({ marginTop: 10 })
globalStyle(`${backup} summary`, { marginBottom: 8, color: color.dim, fontSize: 14 })
