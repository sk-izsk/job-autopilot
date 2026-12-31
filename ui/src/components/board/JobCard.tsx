import type { Job } from '@app-types/api'
import * as styles from '@components/board/board.css'
import { getCardId } from '@hooks/usePageChange'
import { getJobPath } from '@routes/paths'
import { setOrigin } from '@utils/origin'
import React from 'react'
import { Link } from 'react-router'

export const JobCard: React.FC<{ job: Job }> = ({ job: { id, title, company, score } }) => {
  const path = getJobPath(id)

  return (
    <Link
      id={getCardId(path)}
      className={styles.job}
      to={path}
      data-tilt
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
