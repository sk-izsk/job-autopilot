export const PATHS = {
  home: '/',
  all: '/all',
  scored: '/scored',
  applied: '/applied',
  settings: '/settings',
  usage: '/usage',
} as const

export const getJobPath = (id: number) => `/${id}`
