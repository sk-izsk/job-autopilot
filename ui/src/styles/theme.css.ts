import { createGlobalTheme } from '@vanilla-extract/css'

export const vars = createGlobalTheme(':root', {
  color: {
    ground: 'light-dark(#f6f7f5, #161917)',
    card: 'light-dark(#fff, #1f2421)',
    line: 'light-dark(#dde1dc, #333a35)',
    text: 'light-dark(#1c231e, #e8ece9)',
    dim: 'light-dark(#5b665e, #a0aaa3)',
    go: 'light-dark(#17663f, #4fbf86)',
    onGo: 'light-dark(#fff, #0c1a12)',
    warn: 'light-dark(#8a4b00, #f0b05a)',
    required: 'light-dark(#b3261e, #ff8f85)',
    optional: 'light-dark(#245a9c, #8fbdf5)',
  },
})
