import { readStorage, writeStorage } from '@utils/storage'
import { create } from 'zustand'

type Theme = 'light' | 'dark'

const THEME_KEY = 'theme'
const system = window.matchMedia?.('(prefers-color-scheme: dark)')
const getSystemTheme = (): Theme => (system?.matches ? 'dark' : 'light')
const saved = readStorage(THEME_KEY)

interface ThemeState {
  theme: Theme
  toggle: () => void
}

/** Your choice is kept in this browser. Choosing what the Mac has follows the Mac again. */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: saved === 'light' || saved === 'dark' ? saved : getSystemTheme(),
  toggle: () =>
    set(({ theme }) => {
      const next = theme === 'dark' ? 'light' : 'dark'
      const own = next === getSystemTheme() ? '' : next

      writeStorage(THEME_KEY, own)
      // Every colour is a light and a dark one, so this is all it takes. index.html does the same
      // before the first paint.
      document.documentElement.style.colorScheme = own
      return { theme: next }
    }),
}))

system?.addEventListener('change', () => {
  if (!readStorage(THEME_KEY)) {
    useThemeStore.setState({ theme: getSystemTheme() })
  }
})
