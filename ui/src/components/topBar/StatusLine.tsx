import * as styles from '@components/topBar/topBar.css'
import { useToday } from '@hooks/useClock'
import { useOverview } from '@hooks/useOverview'
import { ApiError } from '@services/api'
import { useListStore } from '@stores/listStore'
import { countPlaces } from '@utils/jobs'
import React from 'react'

const useStatusText = () => {
  const { overview, jobs, error, isClosed } = useOverview()
  const day = useListStore((state) => state.day)
  const today = useToday()

  if (isClosed) {
    return 'Closed. You can close this tab.'
  }

  if (error) {
    return error instanceof ApiError
      ? error.message
      : 'Stopped. Run jobpilot in the terminal to start again.'
  }

  if (!overview) {
    return ''
  }

  const count = (...places: Parameters<typeof countPlaces>[3][]) =>
    countPlaces(jobs, day, today, ...places)
  const mode = overview.practice
    ? 'PRACTICE: nothing is sent. '
    : overview.auto
      ? 'AUTOMATIC: complete applications are sent by themselves. '
      : ''

  return `${mode}${overview.running ? 'Finding and writing... ' : ''}${count('ready')} ready, ${count('manual')} to apply yourself, ${count('needs_you', 'needs_jd', 'your_turn')} need you, ${count('submitted')} applied`
}

export const StatusLine: React.FC = () => (
  <span className={styles.status} role="status">
    {useStatusText()}
  </span>
)
