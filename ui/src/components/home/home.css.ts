import { globalStyle, style } from '@vanilla-extract/css'

export const home = style({ paddingTop: '6vh' })
globalStyle(`${home} h2`, { fontSize: 28, textWrap: 'balance' })
export const start = style({ padding: '12px 26px', fontSize: 17 })
