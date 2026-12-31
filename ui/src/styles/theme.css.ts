import { createGlobalTheme } from '@vanilla-extract/css'

// Coffee and amber. Amber is always the one main action of a screen and green always means done.
export const vars = createGlobalTheme(':root', {
  color: {
    ground: 'light-dark(#efe3d3, #0f0a06)',
    card: 'light-dark(#fffaf3, #1d140d)',
    soft: 'light-dark(#f7ecdd, #2a1d13)',
    line: 'light-dark(#dcc7ac, #40301f)',
    text: 'light-dark(#2b1a0d, #f7ebdc)',
    dim: 'light-dark(#6d543d, #c0a88f)',
    go: 'light-dark(#f2a22b, #f5a62e)',
    onGo: '#241302',
    // Amber on cream is too pale for a ring or a small mark.
    accent: 'light-dark(#8a4b00, #f5a62e)',
    done: 'light-dark(#17663f, #7fd6a4)',
    required: 'light-dark(#b3261e, #ff9a90)',
    requiredFill: 'light-dark(#f9dcd9, #6b211b)',
    optional: 'light-dark(#1f5aa0, #93c1f8)',
    warn: 'light-dark(#8a4b00, #f0b05a)',
    note: 'light-dark(#fdeed3, #3a2a10)',
    onNote: 'light-dark(#5a3600, #ffd89a)',
    glass: 'light-dark(#fffaf3b8, #1d140dcc)',
    shine: 'light-dark(#ffffffcc, #ffffff1f)',
    coffee: 'light-dark(#b9692f, #c07a3c)',
  },
  // Four sizes, on a grid of 8.
  text: { title: '40px', head: '20px', body: '16px', small: '13px' },
  radius: { card: '20px', field: '12px', pill: '999px' },
  shadow: {
    low: 'light-dark(0 1px 2px #5a36001a, 0 1px 2px #0006)',
    high: 'light-dark(0 16px 48px #5a360033, 0 16px 48px #000a)',
  },
  ease: {
    out: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    spring: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
  },
})
