import { ApiError } from '@services/api'
import { showToast } from '@stores/toastStore'
import { useRef, useState } from 'react'

/** Waits for what a button started. Until then another press does nothing, so nothing is sent twice. */
export const usePress = (onPress: (() => unknown) | undefined) => {
  // Two quick clicks both come before React draws the button as disabled.
  const isBusyNow = useRef(false)
  const [isBusy, setIsBusy] = useState(false)

  const press = async () => {
    if (!onPress || isBusyNow.current) {
      return
    }

    isBusyNow.current = true
    setIsBusy(true)

    try {
      await onPress()
    } catch (error) {
      showToast((error as Error).message, true, error instanceof ApiError ? error.jobId : undefined)
    } finally {
      isBusyNow.current = false
      setIsBusy(false)
    }
  }

  return { isBusy, press }
}
