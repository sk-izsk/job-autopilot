import { BoardColumn, type Dragged } from '@components/board/BoardColumn'
import { JobCard } from '@components/board/JobCard'
import * as styles from '@components/board/board.css'
import { DayPicker } from '@components/board/DayPicker'
import { SearchBox } from '@components/board/SearchBox'
import { button } from '@components/common/button.css'
import { startCardFrom, useBoardMotion } from '@hooks/useBoardMotion'
import { useToday } from '@hooks/useClock'
import { useRefresh } from '@hooks/useJobAction'
import { useCompleteJobs, useOverview } from '@hooks/useOverview'
import { getCardId } from '@hooks/usePageChange'
import { getJobPath, PATHS } from '@routes/paths'
import { api, overviewQuery } from '@services/api'
import { useListStore } from '@stores/listStore'
import { showToast } from '@stores/toastStore'
import { useQueryClient } from '@tanstack/react-query'
import { cx } from '@utils/cn'
import { formatDay } from '@utils/dates'
import { getDropAction, getJobActions, getOpenDays, groupJobs, sortStages } from '@utils/jobs'
import { plural, toWords } from '@utils/text'
import { Ban, Bookmark, CircleCheck, FileCheck, Hand, type LucideIcon, Send } from 'lucide-react'
import React, { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

const ICONS: Record<string, LucideIcon> = {
  'Needs you': Hand,
  Ready: FileCheck,
  'On its way': Send,
  Applied: CircleCheck,
  'Saved for later': Bookmark,
  Skipped: Ban,
}

/** Every job, from left to right on its way to being applied to. */
export const Board: React.FC = () => {
  const { jobs } = useOverview()
  const { day, search, folded, columns, setDay, toggleGroup } = useListStore()
  const today = useToday()
  const navigate = useNavigate()
  const [dragged, setDragged] = useState<Dragged>(null)
  const complete = useCompleteJobs()
  const queryClient = useQueryClient()
  const refresh = useRefresh()
  const boardRef = useRef<HTMLDivElement>(null)
  const words = toWords(search)
  const groups = groupJobs(jobs, words, day, today)
  const openDays = words.length > 0 ? [] : getOpenDays(jobs, day, today)

  // Skipping, saving and moving back need only the drop. For the rest a job has its own step to finish.
  const dropJob = async (jobId: number, stage: string, from?: DOMRect) => {
    const job = jobs.find(({ id }) => id === jobId)
    const action = job && getDropAction(job, stage)

    if (!action) {
      const isBusy = job && getJobActions(job).wait
      showToast(
        isBusy
          ? 'This job is being written or sent right now. Move it when that is done.'
          : 'A job moves by itself once the step on its page is done.',
        false,
      )
      void navigate(getJobPath(jobId))
      return
    }

    if (from) {
      startCardFrom(getCardId(getJobPath(jobId)), from)
    }

    try {
      if (action !== 'restore') {
        // It lands at once, and the answer of the program follows.
        const status = action === 'skip' ? 'skipped' : 'dismissed'
        await queryClient.cancelQueries({ queryKey: overviewQuery.queryKey })
        queryClient.setQueryData(
          overviewQuery.queryKey,
          (old) =>
            old && {
              ...old,
              jobs: old.jobs.map((it) => (it.id === jobId ? { ...it, status } : it)),
            },
        )
      }

      await api.jobAction(jobId, action)

      if (action === 'restore') {
        showToast('Moved back to where it was before.', false)
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error), false)
    } finally {
      await refresh()
    }
  }

  useBoardMotion(boardRef)

  return (
    <section aria-label="Jobs">
      <div className={styles.tools}>
        <SearchBox />
        <DayPicker jobs={jobs} day={day} onChoose={setDay} />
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

            return (
              <BoardColumn
                key={stage}
                stage={stage}
                Icon={ICONS[stage]}
                count={count}
                dragged={dragged}
                onDrag={setDragged}
                onDropJob={(jobId, from) => void dropJob(jobId, stage, from)}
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
