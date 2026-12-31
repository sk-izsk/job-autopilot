import { button } from '@components/common/button.css'
import * as styles from '@components/topBar/topBar.css'
import { useThemeStore } from '@stores/themeStore'
import { cx } from '@utils/cn'
import { Moon, Sun } from 'lucide-react'
import React from 'react'

export const ThemeButton: React.FC = () => {
  const { theme, toggle } = useThemeStore()
  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      className={cx(button, styles.iconOnly)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode (T)`}
      onClick={toggle}
    >
      {next === 'light' ? <Sun /> : <Moon />}
    </button>
  )
}
