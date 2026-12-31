import type { Job } from '@app-types/api'
import * as styles from '@components/board/board.css'
import { getCardId } from '@hooks/usePageChange'
import { getJobPath } from '@routes/paths'
import { dropGhost, liftGhost } from '@utils/dragGhost'
import { setOrigin } from '@utils/origin'
import React from 'react'
import { Link } from 'react-router'

interface JobCardProps {
  job: Job
  onDrag: (isDragged: boolean) => void
}

export const JobCard: React.FC<JobCardProps> = ({ job: { id, title, company, score }, onDrag }) => {
  const path = getJobPath(id)

  return (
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
  )
}
