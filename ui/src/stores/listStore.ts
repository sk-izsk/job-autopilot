import { type Day, STAGES } from '@utils/jobs'
import { readStorage, writeStorage } from '@utils/storage'
import { create } from 'zustand'

const FOLDED_KEY = 'folded'

const COLUMNS_KEY = 'columns'

const readNames = (key: string): string[] => {
  try {
    const saved: unknown = JSON.parse(readStorage(key) ?? '[]')

    return Array.isArray(saved) ? saved.filter((title) => typeof title === 'string') : []
  } catch {
    return []
  }
}

/** Your order. A column this browser does not know yet comes last, and one that is gone is dropped. */
const readColumns = () => {
  const all = STAGES.map(({ title }) => title)
  const saved = readNames(COLUMNS_KEY).filter((title) => all.includes(title))

  return [...new Set([...saved, ...all])]
}

/** Takes a name out and puts it at a place. */
const place = (columns: string[], title: string, index: number) => {
  const next = columns.filter((name) => name !== title)
  next.splice(index, 0, title)
  writeStorage(COLUMNS_KEY, JSON.stringify(next))

  return next
}

interface ListState {
  day: Day
  search: string
  // The groups you closed, remembered in this browser.
  folded: string[]
  // The order of the board's columns, remembered too.
  columns: string[]
  setDay: (day: Day) => void
  setSearch: (search: string) => void
  toggleGroup: (title: string) => void
  // Puts a column where another one is.
  moveColumn: (title: string, to: string) => void
  stepColumn: (title: string, step: number) => void
}

export const useListStore = create<ListState>((set) => ({
  day: null,
  search: '',
  folded: readNames(FOLDED_KEY),
  columns: readColumns(),
  setDay: (day) => set({ day }),
  setSearch: (search) => set({ search }),
  moveColumn: (title, to) =>
    set(({ columns }) => ({ columns: place(columns, title, columns.indexOf(to)) })),
  stepColumn: (title, step) =>
    set(({ columns }) => ({
      columns: place(
        columns,
        title,
        Math.max(0, Math.min(columns.length - 1, columns.indexOf(title) + step)),
      ),
    })),
  toggleGroup: (title) =>
    set(({ folded }) => {
      const next = folded.includes(title)
        ? folded.filter((name) => name !== title)
        : [...folded, title]

      writeStorage(FOLDED_KEY, JSON.stringify(next))
      return { folded: next }
    }),
}))
