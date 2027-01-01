import { HoldButton } from '@components/common/HoldButton'
import { useRefresh } from '@hooks/useJobAction'
import { useOverview } from '@hooks/useOverview'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { CircleStop } from 'lucide-react'
import React from 'react'

/** Stops the run and everything being written. What is being sent goes on. */
export const CancelButton: React.FC = () => {
  const { overview } = useOverview()
  const refresh = useRefresh()

  if (overview?.cancelling) {
    return null
  }

  return (
    <HoldButton
      onConfirm={async () => {
        await api.cancel()
        showToast('Cancelled. What was finished is kept.', false)
        await refresh()
      }}
    >
      <CircleStop />
      Hold to cancel
    </HoldButton>
  )
}
