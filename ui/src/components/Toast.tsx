import * as styles from '@components/appLayout.css'
import { useOverview } from '@hooks/useOverview'
import { getJobPath, PATHS } from '@routes/paths'
import { useListStore } from '@stores/listStore'
import { useToastStore } from '@stores/toastStore'
import React from 'react'
import { Link } from 'react-router'

/** A short message. When it is about a job, it leads there. */
export const Toast: React.FC = () => {
  const { text, jobId } = useToastStore()
  const { jobs } = useOverview()
  const setDay = useListStore((state) => state.setDay)

  return (
    <div role="alert">
      {text ? (
        <div key={text} className={styles.toast}>
          {text}
          {jobId === undefined ? null : jobs.some(({ id }) => id === jobId) ? (
            <Link className={styles.toastLink} to={getJobPath(jobId)}>
              Open that job
            </Link>
          ) : (
            // It has no page before it is written. It can be from any day.
            <Link className={styles.toastLink} to={PATHS.scored} onClick={() => setDay('')}>
              Open Scored jobs
            </Link>
          )}
        </div>
      ) : null}
    </div>
  )
}
