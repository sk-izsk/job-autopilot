import { Button } from '@components/common/Button'
import { useOverview } from '@hooks/useOverview'
import { api, ApiError } from '@services/api'
import { useProgramStore } from '@stores/programStore'
import { Power } from 'lucide-react'
import React from 'react'

const finish = async () => {
  try {
    await api.finish()
  } catch (error) {
    // Applications are still being sent.
    if (!(error instanceof ApiError) || error.code !== 409) {
      throw error
    }

    if (!window.confirm(`${error.message}. Close anyway?`)) {
      return
    }

    await api.finish(true)
  }

  useProgramStore.setState({ isClosed: true })
}

export const FinishButton: React.FC = () => {
  const { isClosed } = useOverview()

  return (
    <Button onPress={finish} disabled={isClosed}>
      <Power />
      Finish and close
    </Button>
  )
}
