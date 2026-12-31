import type { Day } from '@utils/jobs'
import { readStorage, writeStorage } from '@utils/storage'
import { create } from 'zustand'

const FOLDED_KEY = 'folded'

const readFolded = (): string[] => {
  try {
    const saved: unknown = JSON.parse(readStorage(FOLDED_KEY) ?? '[]')

    return Array.isArray(saved) ? saved.filter((title) => typeof title === 'string') : []
  } catch {
    return []
  }
}

interface ListState {
  day: Day
  search: string
  // The groups you closed, remembered in this browser.
  folded: string[]
  setDay: (day: Day) => void
  setSearch: (search: string) => void
  toggleGroup: (title: string) => void
}

export const useListStore = create<ListState>((set) => ({
  day: null,
  search: '',
  folded: readFolded(),
  setDay: (day) => set({ day }),
  setSearch: (search) => set({ search }),
  toggleGroup: (title) =>
    set(({ folded }) => {
      const next = folded.includes(title)
        ? folded.filter((name) => name !== title)
        : [...folded, title]

      writeStorage(FOLDED_KEY, JSON.stringify(next))
      return { folded: next }
    }),
}))
