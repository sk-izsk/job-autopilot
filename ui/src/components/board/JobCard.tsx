import type { Job } from '@app-types/api'
import * as styles from '@components/board/board.css'
import { DeleteButton } from '@components/job/DeleteButton'
import { getCardId } from '@hooks/usePageChange'
import { getJobPath } from '@routes/paths'
import { dropGhost, liftGhost } from '@utils/dragGhost'
import { getJobActions } from '@utils/jobs'
import { setOrigin } from '@utils/origin'
import React from 'react'
import { Link } from 'react-router'

interface JobCardProps {
  job: Job
  onDrag: (isDragged: boolean) => void
}

export const JobCard: React.FC<JobCardProps> = ({ job, onDrag }) => {
  const { id, title, company, score } = job
  const path = getJobPath(id)

  return (
    <div className={styles.slot}>
      <Link
        id={getCardId(path)}
        className={styles.job}
        to={path}
        data-tilt
        draggable
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'move'
          liftGhost(event.currentTarget, event)
          onDrag(true)
        }}
        onDragEnd={() => {
          dropGhost(false)
          onDrag(false)
        }}
        onClick={({ currentTarget }) => setOrigin(currentTarget)}
      >
        <span className={styles.jobTitle}>{title}</span>
        <small className={styles.jobNote}>
          {company}
          {score ? (
            <>
              {', '}
              <span className={styles.score}>{score}</span> of 100
            </>
          ) : null}
        </small>
      </Link>
      {getJobActions(job).delete ? <DeleteButton job={job} iconClassName={styles.bin} /> : null}
    </div>
  )
}
