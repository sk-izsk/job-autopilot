export const PATHS = { home: '/', all: '/all', settings: '/settings', usage: '/usage' } as const

export const getJobPath = (id: number) => `/${id}`
