import type { Notice } from '@app-types/api'
import { showToast, useToastStore } from '@stores/toastStore'
import { playSound } from '@utils/sounds'
import { useEffect, useRef } from 'react'

/** Shows an alert that arrives while the page is open. The ones from before stay in the drawer. */
export const useNoticeToast = (notices: Notice[] | undefined, isDrawerOpen: boolean) => {
  const newest = useRef<number>(null)

  useEffect(() => {
    if (!notices) {
      return
    }

    const [first] = notices
    const isNew = newest.current !== null && (first?.id ?? 0) > newest.current
    newest.current = first?.id ?? 0

    if (isNew && first && !isDrawerOpen && !useToastStore.getState().text) {
      showToast(first.text, false, first.job_id ?? undefined)
      playSound('alert')
    }
  }, [notices, isDrawerOpen])
}
