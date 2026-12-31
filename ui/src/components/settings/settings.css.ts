import { NARROW_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color, text } = vars

export const settings = style({ display: 'grid', gap: 24, maxWidth: 960, margin: '0 auto' })
export const head = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
})
// Stays in view, because every change is confirmed here.
export const saving = style({
  position: 'fixed',
  zIndex: 1,
  left: '50%',
  bottom: 16,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
  width: 'min(480px, calc(100vw - 32px))',
  padding: '8px 8px 8px 24px',
  borderRadius: 28,
  background: color.glass,
  backdropFilter: 'blur(16px)',
  boxShadow: `inset 0 0 0 1px ${color.line}, ${vars.shadow.high}`,
  translate: '-50%',
})
export const cardNote = style({ margin: '0 0 16px', color: color.dim })

export const option = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(160px, 1fr) minmax(0, 2fr)',
  alignItems: 'start',
  gap: '8px 32px',
  padding: '16px 0',
  borderTop: `1px solid ${color.line}`,
  ':last-child': { paddingBottom: 0 },
  '@media': { [NARROW_QUERY]: { gridTemplateColumns: 'minmax(0, 1fr)' } },
})
export const optionNote = style({ display: 'block', marginTop: 4, color: color.dim })
export const picks = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
globalStyle(`${picks} > p`, { flexBasis: '100%', margin: 0 })
globalStyle(`${picks} > div:not([role])`, { flex: '1 1 100%', minWidth: 0 })
export const number = style({ width: 96 })

export const chooser = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(128px, 1fr) minmax(0, 2fr) minmax(104px, 1fr)',
  gap: 8,
  '@media': { '(max-width: 620px)': { gridTemplateColumns: 'minmax(0, 1fr)' } },
})
export const choice = style({
  display: 'grid',
  alignContent: 'start',
  gap: 4,
  minWidth: 0,
  color: color.dim,
  fontSize: text.small,
  lineHeight: '16px',
})
globalStyle(`${choice} :is(select, input)`, {
  color: color.text,
  fontSize: text.body,
  lineHeight: '24px',
})
export const hint = style({ gridColumn: '1 / -1', color: color.warn })
export const share = style({ display: 'block', marginTop: 8, fontSize: text.small })
globalStyle(`${share} progress`, { display: 'block', height: 8, marginTop: 4 })
export const backup = style({ marginTop: 8 })
globalStyle(`${backup} summary`, { padding: '8px 0', color: color.dim, fontSize: text.small })
