import { NARROW_QUERY } from '@styles/media'
import { vars } from '@styles/theme.css'
import { globalStyle, style } from '@vanilla-extract/css'

const { color } = vars

export const page = style({
  display: 'grid',
  height: '100vh',
  gridTemplate: 'auto minmax(0, 1fr) / 340px minmax(0, 1fr)',
  '@media': { [NARROW_QUERY]: { gridTemplate: 'auto 38vh minmax(0, 1fr) / minmax(0, 1fr)' } },
})
export const alone = style({
  gridTemplate: 'auto minmax(0, 1fr) / minmax(0, 1fr)',
  '@media': { [NARROW_QUERY]: { gridTemplate: 'auto minmax(0, 1fr) / minmax(0, 1fr)' } },
})
export const main = style({ overflow: 'auto', padding: '24px 28px 80px' })
globalStyle(`${main} > *`, { maxWidth: 780 })

export const toast = style({
  position: 'fixed',
  zIndex: 3,
  right: 20,
  bottom: 20,
  maxWidth: 'min(420px, calc(100vw - 40px))',
  padding: '10px 16px',
  borderRadius: 8,
  background: color.text,
  color: color.ground,
  overflowWrap: 'anywhere',
  ':empty': { display: 'none' },
})
