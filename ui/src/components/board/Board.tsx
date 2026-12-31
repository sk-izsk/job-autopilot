import { BoardColumn, type Dragged } from '@components/board/BoardColumn'
import { JobCard } from '@components/board/JobCard'
import * as styles from '@components/board/board.css'
import { DayPicker } from '@components/board/DayPicker'
import { SearchBox } from '@components/board/SearchBox'
import { button } from '@components/common/button.css'
import { useBoardMotion } from '@hooks/useBoardMotion'
import { useToday } from '@hooks/useClock'
import { useCompleteJobs, useOverview } from '@hooks/useOverview'
import { getJobPath, PATHS } from '@routes/paths'
import { useListStore } from '@stores/listStore'
import { showToast } from '@stores/toastStore'
import { cx } from '@utils/cn'
import { formatDay } from '@utils/dates'
import { getOpenDays, groupJobs, sortStages } from '@utils/jobs'
import { plural, toWords } from '@utils/text'
import { Bookmark, CircleCheck, FileCheck, Hand, type LucideIcon, Send } from 'lucide-react'
import React, { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

const ICONS: Record<string, LucideIcon> = {
  'Needs you': Hand,
  Ready: FileCheck,
  'On its way': Send,
  Applied: CircleCheck,
  'Saved for later': Bookmark,
}

/** Every job, from left to right on its way to being applied to. */
export const Board: React.FC = () => {
  const { jobs } = useOverview()
  const { day, search, folded, columns, setDay, toggleGroup } = useListStore()
  const today = useToday()
  const navigate = useNavigate()
  const [dragged, setDragged] = useState<Dragged>(null)
  const complete = useCompleteJobs()
  const boardRef = useRef<HTMLDivElement>(null)
  const words = toWords(search)
  const groups = groupJobs(jobs, words, day, today)
  const openDays = words.length > 0 ? [] : getOpenDays(jobs, day, today)

  // A job cannot be put in a column by hand: it gets there once its own step is done.
  const openDropped = (jobId: number) => {
    showToast('A job moves by itself once the step on its page is done.', false)
    void navigate(getJobPath(jobId))
  }

  useBoardMotion(boardRef)

  return (
    <section aria-label="Jobs">
      <div className={styles.tools}>
        <SearchBox />
        <DayPicker jobs={jobs} />
        {complete.length > 0 ? (
          <Link className={cx(button, styles.sendAll)} to={PATHS.all}>
            <Send />
            Send all complete ({complete.length})
          </Link>
        ) : null}
      </div>
      {groups.length > 0 ? (
        <div ref={boardRef} className={styles.board}>
          {sortStages(columns).map(({ title: stage, groups: titles, empty }) => {
            const here = groups.filter(({ title }) => titles.includes(title))
            const count = here.reduce((sum, group) => sum + group.jobs.length, 0)

            if (count === 0 && empty === null) {
              return null
            }

            return (
              <BoardColumn
                key={stage}
                stage={stage}
                Icon={ICONS[stage]}
                count={count}
                dragged={dragged}
                onDrag={setDragged}
                onDropJob={openDropped}
              >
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
                      <JobCard
                        key={job.id}
                        job={job}
                        onDrag={(isDragged) =>
                          setDragged(isDragged ? { stage, jobId: job.id } : null)
                        }
                      />
                    ))}
                  </details>
                ))}
                {count === 0 ? <p className={styles.empty}>{empty}</p> : null}
              </BoardColumn>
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
