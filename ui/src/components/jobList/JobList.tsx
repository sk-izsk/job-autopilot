import { button, tones } from '@components/common/button.css'
import { DayPicker } from '@components/jobList/DayPicker'
import * as styles from '@components/jobList/jobList.css'
import { useToday } from '@hooks/useClock'
import { useCompleteJobs, useOverview } from '@hooks/useOverview'
import { getJobPath, PATHS } from '@routes/paths'
import { useListStore } from '@stores/listStore'
import { field } from '@styles/layout.css'
import { cx } from '@utils/cn'
import { formatDay } from '@utils/dates'
import { getOpenDays, groupJobs } from '@utils/jobs'
import { joinParts, toWords } from '@utils/text'
import React, { useEffect, useRef } from 'react'
import { NavLink } from 'react-router'

export const JobList: React.FC = () => {
  const { overview, jobs } = useOverview()
  const { day, search, folded, setDay, setSearch, toggleGroup } = useListStore()
  const today = useToday()
  const complete = useCompleteJobs()
  const listRef = useRef<HTMLElement>(null)
  const words = toWords(search)
  const groups = groupJobs(jobs, words, day, today)
  const openDays = words.length > 0 ? [] : getOpenDays(jobs, day, today)
  const isLoaded = Boolean(overview)

  useEffect(() => {
    listRef.current?.scrollTo?.(0, 0)
  }, [day, search])

  // After a reload the open job is somewhere in a long list.
  useEffect(() => {
    if (isLoaded) {
      listRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'center' })
    }
  }, [isLoaded])

  return (
    <nav ref={listRef} className={styles.list} aria-label="Jobs">
      <div className={styles.tools}>
        <input
          className={field}
          type="search"
          placeholder="Search all days"
          aria-label="Search all days"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <DayPicker />
      </div>
      {complete.length > 0 ? (
        <NavLink className={cx(button, tones.go, styles.sendAll)} to={PATHS.all}>
          Send all complete ({complete.length})
        </NavLink>
      ) : null}
      {groups.map(({ title, jobs: groupJobsList }) => (
        <details key={title} open={words.length > 0 || !folded.includes(title)}>
          <summary
            className={styles.groupTitle}
            onClick={(event) => {
              event.preventDefault()
              toggleGroup(title)
            }}
          >
            {title} ({groupJobsList.length})
          </summary>
          {groupJobsList.map(({ id, title: name, company, score }) => (
            <NavLink key={id} className={styles.job} to={getJobPath(id)}>
              {name}
              <small>{joinParts(company, score ? `${score}/100` : null)}</small>
            </NavLink>
          ))}
        </details>
      ))}
      {isLoaded && groups.length === 0 ? (
        <p className={styles.note}>
          {words.length > 0 ? 'No job matches.' : 'No jobs from this day.'}
        </p>
      ) : null}
      {openDays.length > 0 ? <p className={styles.note}>Still open from other days</p> : null}
      {openDays.map(({ day: name, count }) => (
        <button key={name} type="button" className={styles.job} onClick={() => setDay(name)}>
          {formatDay(name)} ({count})
        </button>
      ))}
    </nav>
  )
}
