import type { Progress } from '@app-types/api'
import * as styles from '@components/topBar/topBar.css'
import { useNow, useToday } from '@hooks/useClock'
import { useOverview } from '@hooks/useOverview'
import { dim } from '@styles/layout.css'
import { countPlaces } from '@utils/jobs'
import { getTimes, getWork } from '@utils/progress'
import React, { useId } from 'react'

const RunTimes: React.FC<{ progress: Progress | null | undefined }> = ({ progress }) => (
  <span className={dim}>{getTimes(progress, useNow())}</span>
)

export const RunProgress: React.FC = () => {
  const { overview, jobs, error, isClosed } = useOverview()
  const today = useToday()
  const textId = useId()
  const work =
    overview && !error && !isClosed
      ? getWork({ ...overview, writing: countPlaces(jobs, null, today, 'preparing') })
      : null

  if (!work) {
    return null
  }

  return (
    <div className={styles.work}>
      <div className={styles.workText}>
        <span>
          {work.pct === null ? null : <strong className={styles.percent}>{work.pct}%</strong>}
          <span id={textId}>{work.text}</span>
        </span>
        {overview?.running ? <RunTimes progress={overview.progress} /> : null}
      </div>
      {/* Without a number the bar moves by itself. */}
      <progress aria-labelledby={textId} max={100} value={work.pct ?? undefined} />
    </div>
  )
}
