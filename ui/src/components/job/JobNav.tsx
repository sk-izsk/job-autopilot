import { button } from '@components/common/button.css'
import * as styles from '@components/job/job.css'
import { useToday } from '@hooks/useClock'
import { useOverview } from '@hooks/useOverview'
import { getJobPath, PATHS } from '@routes/paths'
import { useListStore } from '@stores/listStore'
import { getBoardOrder, sortStages } from '@utils/jobs'
import { toWords } from '@utils/text'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import React from 'react'
import { Link } from 'react-router'

/** Back to the board, or on to the job that comes after this one there. */
export const JobNav: React.FC<{ jobId: number }> = ({ jobId }) => {
  const { jobs } = useOverview()
  const day = useListStore((state) => state.day)
  const search = useListStore((state) => state.search)
  const columns = useListStore((state) => state.columns)
  const order = getBoardOrder(jobs, toWords(search), day, useToday(), sortStages(columns))
  const next = order[order.findIndex(({ id }) => id === jobId) + 1]

  return (
    <nav className={styles.nav} aria-label="Between jobs">
      <Link className={button} to={PATHS.home}>
        <ArrowLeft />
        All jobs
      </Link>
      {next ? (
        <Link className={button} to={getJobPath(next.id)}>
          Next: {next.company}
          <ArrowRight />
        </Link>
      ) : null}
    </nav>
  )
}
