import type { ScoredJob } from '@app-types/api'
import * as board from '@components/board/board.css'
import { DayPicker } from '@components/board/DayPicker'
import { SearchBox } from '@components/board/SearchBox'
import { Button } from '@components/common/Button'
import { WaitingLinks } from '@components/scored/WaitingLinks'
import { ScoredItem } from '@components/scored/ScoredItem'
import * as styles from '@components/scored/scored.css'
import { useToday } from '@hooks/useClock'
import { useRefresh } from '@hooks/useJobAction'
import { PATHS } from '@routes/paths'
import { api, scoredQuery } from '@services/api'
import { useListStore } from '@stores/listStore'
import { showToast } from '@stores/toastStore'
import { dim } from '@styles/layout.css'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { plural, toPlain, toWords } from '@utils/text'
import { Link2, PenLine } from 'lucide-react'
import React, { useState } from 'react'
import { useNavigate } from 'react-router'

const NO_JOBS: ScoredJob[] = []

/** Everything that got a score but was not written, for you to have the last word. */
const ScoredScreen: React.FC = () => {
  const { data, isError } = useQuery(scoredQuery)
  const { day, search, setDay } = useListStore()
  const today = useToday()
  const navigate = useNavigate()
  const refresh = useRefresh()
  const queryClient = useQueryClient()
  // Ticks stay while you look at another day.
  const [ticked, setTicked] = useState<number[]>([])
  const [isOnlyMine, setIsOnlyMine] = useState(false)
  const jobs = data?.jobs ?? NO_JOBS
  const waiting = data?.waiting ?? []
  const words = toWords(search)
  const found = jobs.filter((job) => {
    const text = toPlain([job.title, job.company, job.location].join(' '))

    return words.length > 0
      ? words.every((word) => text.includes(word))
      : day === '' || job.day === (day ?? today)
  })
  const mine = found.filter((job) => job.mine)
  const shown = isOnlyMine ? mine : found
  const chosen = jobs.filter(({ id }) => ticked.includes(id)).map(({ id }) => id)

  const write = async () => {
    const { writing, failed } = await api.writeJobs(chosen)

    showToast(
      `Writing ${plural(writing, 'application')}.${failed.length > 0 ? ` Not written: ${failed.join('; ')}` : ''}`,
      failed.length > 0,
    )
    setTicked([])
    await Promise.all([
      refresh(),
      queryClient.invalidateQueries({ queryKey: scoredQuery.queryKey }),
    ])

    if (writing > 0) {
      void navigate(PATHS.home)
    }
  }

  return (
    <section aria-labelledby="scored-title">
      <h2 id="scored-title">Scored jobs</h2>
      <p className={dim}>
        Jobs that got a score but were not written. Open one for its details. Tick the ones you like
        to write them, whatever their score.
      </p>
      <div className={board.tools}>
        <SearchBox />
        <DayPicker jobs={jobs} day={day} onChoose={setDay} />
        <Button aria-pressed={isOnlyMine} onPress={() => setIsOnlyMine(!isOnlyMine)}>
          <Link2 />
          Added by you ({mine.length + waiting.length})
        </Button>
        {data ? <span className={dim}>{plural(shown.length, 'job')}</span> : null}
      </div>
      {waiting.length > 0 && words.length === 0 ? <WaitingLinks links={waiting} /> : null}
      {shown.length > 0 ? (
        <ul className={styles.list}>
          {shown.map((job) => (
            <ScoredItem
              key={job.id}
              job={job}
              isChosen={ticked.includes(job.id)}
              onChoose={(isChosen) =>
                setTicked((current) =>
                  isChosen ? [...current, job.id] : current.filter((id) => id !== job.id),
                )
              }
            />
          ))}
        </ul>
      ) : (
        <p className={board.empty}>
          {isError
            ? 'The scored jobs could not be read.'
            : !data
              ? 'Loading the scored jobs...'
              : words.length > 0
                ? 'No job matches.'
                : isOnlyMine
                  ? 'None of your own links were scored on this day.'
                  : 'No jobs were scored on this day.'}
        </p>
      )}
      {chosen.length > 0 ? (
        <div className={styles.bar}>
          <Button tone="go" onPress={write}>
            <PenLine />
            Write {plural(chosen.length, 'application')}
          </Button>
          <Button onPress={() => setTicked([])}>Untick all</Button>
        </div>
      ) : null}
    </section>
  )
}

export default ScoredScreen
