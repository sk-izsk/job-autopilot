import { SEARCH_ID } from '@components/board/SearchBox'
import { PATHS } from '@routes/paths'
import { openModal } from '@stores/modalStore'
import { useSoundStore } from '@stores/soundStore'
import { useThemeStore } from '@stores/themeStore'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

const TYPING = 'textarea, select, input:not([type="checkbox"], [type="radio"])'

/** Single keys, while you are not typing. None of them sends, skips or starts anything. */
export const useShortcuts = () => {
  const navigate = useNavigate()

  useEffect(() => {
    const goHome = () => void navigate(PATHS.home)
    const actions: Record<string, () => void> = {
      l: () => openModal('links'),
      h: goHome,
      t: () => useThemeStore.getState().toggle(),
      m: () => useSoundStore.getState().toggle(),
      '?': () => openModal('keys'),
      '/': () => {
        const search = document.getElementById(SEARCH_ID)

        if (search) {
          search.focus()
        } else {
          void navigate(PATHS.home, { state: { focus: SEARCH_ID } })
        }
      },
    }

    const press = (event: KeyboardEvent) => {
      const { key, target, metaKey, ctrlKey, altKey, repeat, isComposing } = event
      const isTyping = target instanceof Element && target.closest(TYPING)
      const action = actions[key.toLowerCase()]

      if (
        !action ||
        isTyping ||
        metaKey ||
        ctrlKey ||
        altKey ||
        repeat ||
        isComposing ||
        document.querySelector('dialog[open]')
      ) {
        return
      }

      // Or the key itself ends up in the field that opens.
      event.preventDefault()
      action()
    }

    window.addEventListener('keydown', press)

    return () => window.removeEventListener('keydown', press)
  }, [navigate])
}
