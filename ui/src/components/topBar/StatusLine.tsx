import type { JobStatus } from '@app-types/api'
import * as styles from '@components/topBar/topBar.css'
import { useToday } from '@hooks/useClock'
import { useOverview } from '@hooks/useOverview'
import { ApiError } from '@services/api'
import { useListStore } from '@stores/listStore'
import { countNeedsYou, countPlaces } from '@utils/jobs'
import React from 'react'

const Counts: React.FC = () => {
  const { overview, jobs } = useOverview()
  const day = useListStore((state) => state.day)
  const today = useToday()
  const count = (...places: JobStatus[]) => countPlaces(jobs, day, today, ...places)

  return (
    <>
      {overview?.practice ? (
        <strong className={styles.mode}>PRACTICE: nothing is sent</strong>
      ) : overview?.auto ? (
        <strong className={styles.mode}>
          AUTOMATIC: complete applications are sent by themselves
        </strong>
      ) : null}
      {overview?.running ? 'Finding and writing... ' : ''}
      {count('ready')} ready, {count('manual')} to apply yourself, {countNeedsYou(jobs, day, today)}{' '}
      need you, {count('submitted')} applied
    </>
  )
}

export const StatusLine: React.FC = () => {
  const { overview, error, isClosed } = useOverview()
  const problem = isClosed
    ? 'Closed. You can close this tab.'
    : error instanceof ApiError
      ? error.message
      : error
        ? 'Stopped. Run jobpilot in the terminal to start again.'
        : ''

  return (
    <span className={styles.status} role="status">
      {problem ? <strong className={styles.mode}>{problem}</strong> : overview ? <Counts /> : null}
    </span>
  )
}
