import type { ScoredJob } from '@app-types/api'
import { ExternalLink } from '@components/common/ExternalLink'
import * as styles from '@components/scored/scored.css'
import { postingQuery } from '@services/api'
import { dim } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import { joinParts } from '@utils/text'
import { ChevronDown, Link2 } from 'lucide-react'
import React, { useState } from 'react'

const getMark = ({ quick, score, lowest }: ScoredJob) =>
  quick
    ? 'Only a quick look'
    : score < lowest
      ? `Below your lowest score (${lowest})`
      : 'Good enough, waiting to be written'

const Details: React.FC<{ job: ScoredJob }> = ({ job }) => {
  const { data, isError } = useQuery(postingQuery(job.id))

  return (
    <div className={styles.more}>
      <p>
        {joinParts(
          job.tier && `Fit: ${job.tier}`,
          job.posted && `Posted ${job.posted}`,
          job.source && `From ${job.source}`,
        )}
      </p>
      <p>
        <ExternalLink href={job.url}>Open the job page</ExternalLink>
      </p>
      {data ? (
        data.description ? (
          <pre className={styles.posting} tabIndex={0} role="region" aria-label="Job posting">
            {data.description}
          </pre>
        ) : (
          <p className={dim}>No description was saved. It is read when you write this one.</p>
        )
      ) : (
        <p className={dim}>
          {isError ? 'The posting could not be loaded.' : 'Loading the posting...'}
        </p>
      )}
    </div>
  )
}

interface ScoredItemProps {
  job: ScoredJob
  isChosen: boolean
  onChoose: (isChosen: boolean) => void
}

export const ScoredItem: React.FC<ScoredItemProps> = ({ job, isChosen, onChoose }) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <li className={styles.item}>
      <label className={styles.tick}>
        <input
          type="checkbox"
          aria-label={[job.title, job.company].filter(Boolean).join(' at ')}
          checked={isChosen}
          onChange={({ target }) => onChoose(target.checked)}
        />
      </label>
      <details
        className={styles.job}
        onToggle={({ currentTarget }) => setIsOpen(currentTarget.open)}
      >
        <summary className={styles.summary}>
          <span className={styles.score}>{job.score}</span>
          <span>
            <strong>{job.title}</strong>
            {job.mine ? (
              <span className={styles.tag}>
                <Link2 />
                Added by you
              </span>
            ) : null}
            <small>{joinParts(job.company, job.location, getMark(job))}</small>
            {job.reason ? <small>{job.reason}</small> : null}
          </span>
          <ChevronDown />
        </summary>
        {isOpen ? <Details job={job} /> : null}
      </details>
    </li>
  )
}
