import { JobCard } from '@components/board/JobCard'
import * as styles from '@components/board/board.css'
import { DayPicker } from '@components/board/DayPicker'
import { SearchBox } from '@components/board/SearchBox'
import { button } from '@components/common/button.css'
import { useToday } from '@hooks/useClock'
import { useCompleteJobs, useOverview } from '@hooks/useOverview'
import { PATHS } from '@routes/paths'
import { useListStore } from '@stores/listStore'
import { cx } from '@utils/cn'
import { formatDay } from '@utils/dates'
import { getOpenDays, groupJobs, STAGES } from '@utils/jobs'
import { plural, toWords } from '@utils/text'
import { CircleCheck, FileCheck, Hand, type LucideIcon, Send } from 'lucide-react'
import React from 'react'
import { Link } from 'react-router'

const ICONS: Record<string, LucideIcon> = {
  'Needs you': Hand,
  Ready: FileCheck,
  'On its way': Send,
  Applied: CircleCheck,
}

/** Every job, from left to right on its way to being applied to. */
export const Board: React.FC = () => {
  const { jobs } = useOverview()
  const { day, search, folded, setDay, toggleGroup } = useListStore()
  const today = useToday()
  const complete = useCompleteJobs()
  const words = toWords(search)
  const groups = groupJobs(jobs, words, day, today)
  const openDays = words.length > 0 ? [] : getOpenDays(jobs, day, today)

  return (
    <section aria-label="Jobs">
      <div className={styles.tools}>
        <SearchBox />
        <DayPicker />
        {complete.length > 0 ? (
          <Link className={cx(button, styles.sendAll)} to={PATHS.all}>
            <Send />
            Send all complete ({complete.length})
          </Link>
        ) : null}
      </div>
      {groups.length > 0 ? (
        <div className={styles.board}>
          {STAGES.map(({ title: stage, groups: titles, empty }) => {
            const here = groups.filter(({ title }) => titles.includes(title))
            const Icon = ICONS[stage]
            const count = here.reduce((sum, group) => sum + group.jobs.length, 0)

            return (
              <section key={stage} className={styles.column} aria-label={stage}>
                <h3>
                  <Icon />
                  {stage} <span>{count}</span>
                </h3>
                {here.map(({ title, jobs: found }) => (
                  <details key={title} open={words.length > 0 || !folded.includes(title)}>
                    <summary
                      className={styles.groupTitle}
                      onClick={(event) => {
                        event.preventDefault()
                        toggleGroup(title)
                      }}
                    >
                      {title} ({found.length})
                    </summary>
                    {found.map((job) => (
                      <JobCard key={job.id} job={job} />
                    ))}
                  </details>
                ))}
                {count === 0 ? <p className={styles.empty}>{empty}</p> : null}
              </section>
            )
          })}
        </div>
      ) : (
        <p className={styles.empty}>
          {words.length > 0 ? 'No job matches.' : 'No jobs from this day.'}
        </p>
      )}
      {openDays.length > 0 ? (
        <section className={styles.tools} aria-label="Still open from other days">
          <strong>Still open from other days</strong>
          {openDays.map(({ day: name, count }) => (
            <button key={name} type="button" className={button} onClick={() => setDay(name)}>
              {formatDay(name)}: {plural(count, 'job')}
            </button>
          ))}
        </section>
      ) : null}
    </section>
  )
}
