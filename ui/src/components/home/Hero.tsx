import { Cup } from '@components/common/Cup'
import * as styles from '@components/home/home.css'
import { CancelButton } from '@components/topBar/CancelButton'
import { RunTimes } from '@components/topBar/RunProgress'
import { useToday } from '@hooks/useClock'
import { useOverview } from '@hooks/useOverview'
import { useListStore } from '@stores/listStore'
import { countNeedsYou, countPlaces, isOnDay } from '@utils/jobs'
import { getWork } from '@utils/progress'
import { plural } from '@utils/text'
import type { PropsWithChildren } from 'react'
import React from 'react'

const getHeadline = (waiting: number, ready: number) =>
  waiting > 0
    ? plural(waiting, 'job needs you', 'jobs need you')
    : ready > 0
      ? plural(ready, 'application is ready to review', 'applications are ready to review')
      : 'Nothing needs you right now'

/** What needs you now, or how far the run is. The children are what you can start. */
export const Hero: React.FC<PropsWithChildren> = ({ children }) => {
  const { overview, jobs } = useOverview()
  const day = useListStore((state) => state.day)
  const today = useToday()
  const isRunning = overview?.running ?? false
  const work = isRunning ? getWork({ ...overview!, writing: 0 }) : null
  const shown = jobs.filter(
    (job) => !['dismissed', 'skipped'].includes(job.status) && isOnDay(job, day, today),
  ).length
  const applied = countPlaces(jobs, day, today, 'submitted')
  const waiting = countNeedsYou(jobs, day, today)
  const percent = isRunning ? (work?.pct ?? 0) : shown > 0 ? (applied / shown) * 100 : 0

  return (
    <section className={styles.hero}>
      <div>
        <Cup percent={percent} isMoving={isRunning} />
        <p className={styles.caption}>
          {isRunning
            ? work?.pct === null
              ? ''
              : `${work?.pct}%`
            : `${applied} of ${shown} applied`}
        </p>
      </div>
      <div className={styles.words}>
        {isRunning ? (
          <>
            <h2>Working on it</h2>
            <p>
              Applications appear below as they are ready. You can review the first ones while the
              rest are written.
            </p>
            <div
              className={styles.run}
              role="progressbar"
              aria-label={work?.text}
              aria-valuenow={work?.pct ?? undefined}
            >
              <span
                className={styles.runFill}
                style={{ transform: `scaleX(${(work?.pct ?? 0) / 100})` }}
              />
              {work?.text}
            </div>
            <p>
              <RunTimes progress={overview?.progress} />
            </p>
            <CancelButton />
          </>
        ) : (
          <>
            <h2>{getHeadline(waiting, countPlaces(jobs, day, today, 'ready'))}</h2>
            {children}
          </>
        )}
      </div>
    </section>
  )
}
