import { globalStyle, style } from '@vanilla-extract/css'

export const page = style({ maxWidth: 880, margin: '0 auto' })
export const list = style({ display: 'grid', gap: 8, margin: '14px 0', padding: 0 })
export const item = style({ display: 'flex', alignItems: 'center', gap: 10 })
globalStyle(`${item} > label`, { flex: 1, minWidth: 0, overflowWrap: 'anywhere' })
