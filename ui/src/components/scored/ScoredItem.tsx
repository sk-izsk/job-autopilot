import type { JobAction, ScoredJob } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import { HoldButton } from '@components/common/HoldButton'
import { DeleteButton } from '@components/job/DeleteButton'
import * as styles from '@components/scored/scored.css'
import { useJobAction } from '@hooks/useJobAction'
import { postingQuery, scoredQuery } from '@services/api'
import { dim, row } from '@styles/layout.css'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cx } from '@utils/cn'
import { formatDay } from '@utils/dates'
import { joinParts } from '@utils/text'
import { Ban, Check, ChevronDown, CircleCheck, Link2 } from 'lucide-react'
import React, { useState } from 'react'

const getMark = ({ quick, score, lowest }: ScoredJob) =>
  quick
    ? 'Only a quick look'
    : score < lowest
      ? `Below your lowest score (${lowest})`
      : 'Good enough, waiting to be written'

const Details: React.FC<{ job: ScoredJob }> = ({ job }) => {
  const { data, isError } = useQuery(postingQuery(job.id))
  const act = useJobAction(job.id)
  const queryClient = useQueryClient()
  const finish = async (action: JobAction) => {
    await act(action)
    await queryClient.invalidateQueries({ queryKey: scoredQuery.queryKey })
  }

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
      <div className={row}>
        <Button onPress={() => finish('applied')}>
          <Check />I already applied
        </Button>
        <HoldButton onConfirm={() => finish('skip')}>
          <Ban />
          Hold to skip
        </HoldButton>
        <DeleteButton job={job} />
      </div>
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
            {job.applied ? (
              <span className={cx(styles.tag, styles.applied)}>
                <CircleCheck />
                {job.applied.same ? 'You applied on' : 'Applied for another job here on'}{' '}
                {formatDay(job.applied.day)}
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
