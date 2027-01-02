import * as styles from '@components/applied/applied.css'
import { Button } from '@components/common/Button'
import { OutcomePicker } from '@components/job/OutcomePicker'
import { table, wide } from '@components/usage/usage.css'
import { useJobAction } from '@hooks/useJobAction'
import { getJobPath } from '@routes/paths'
import { dim } from '@styles/layout.css'
import { type AppliedRow, COLUMNS, type Sort } from '@utils/applied'
import { cx } from '@utils/cn'
import { formatDay } from '@utils/dates'
import { ArrowDown, ArrowUp } from 'lucide-react'
import React from 'react'
import { Link } from 'react-router'

const FILES = [
  { file: 'resume.pdf', title: 'CV' },
  { file: 'cover_letter.pdf', title: 'Letter' },
]

const Day: React.FC<{ day: string }> = ({ day }) =>
  day ? (
    <time dateTime={day} title={day}>
      {formatDay(day)}
    </time>
  ) : (
    '-'
  )

const Row: React.FC<{ row: AppliedRow; keepFilesDays?: number }> = ({ row, keepFilesDays }) => {
  const { job, place } = row
  const act = useJobAction(job.id)
  const files = FILES.filter(({ file }) => job.files.includes(file))

  return (
    <tr>
      <th scope="row">{job.company}</th>
      <td>
        <Link to={getJobPath(job.id)}>{job.title || 'Open the job'}</Link>
        {job.location ? <small>{job.location}</small> : null}
      </td>
      <td>
        <OutcomePicker job={job} hiddenLabel={`Status of ${job.title} at ${job.company}`} />
        {place ? <small>Now under: {place}</small> : null}
      </td>
      <td>
        <Day day={row.appliedDay} />
      </td>
      <td>
        <Day day={row.foundDay} />
      </td>
      <td>
        <Day day={row.followUp} />
      </td>
      <td>{row.score === '' ? '-' : row.score}</td>
      <td>{row.source || '-'}</td>
      <td>
        {files.length > 0 ? (
          <div className={styles.files}>
            {files.map(({ file, title }) => (
              <Button
                key={file}
                aria-label={`${title} for ${job.title} at ${job.company}`}
                onPress={() => act('show', { file })}
              >
                {title}
              </Button>
            ))}
          </div>
        ) : (
          // Only a job with written documents has a page count.
          <span className={dim}>
            {job.pages
              ? `Deleted${keepFilesDays ? ` after ${keepFilesDays} days` : ''}`
              : 'None written'}
          </span>
        )}
      </td>
    </tr>
  )
}

interface AppliedTableProps {
  rows: AppliedRow[]
  sort: Sort
  onSort: (sort: Sort) => void
  keepFilesDays?: number
}

export const AppliedTable: React.FC<AppliedTableProps> = ({
  rows,
  sort,
  onSort,
  keepFilesDays,
}) => (
  <div className={wide} role="region" aria-label="Applied jobs" tabIndex={0}>
    <table className={cx(table, styles.applied)}>
      <thead>
        <tr>
          {COLUMNS.map(({ key, title }) => {
            const isSorted = sort.key === key
            const Arrow = sort.isDown ? ArrowDown : ArrowUp

            return (
              <th
                key={key}
                scope="col"
                aria-sort={isSorted ? (sort.isDown ? 'descending' : 'ascending') : undefined}
              >
                <button
                  type="button"
                  className={styles.sort}
                  onClick={() => onSort({ key, isDown: isSorted && !sort.isDown })}
                >
                  {title}
                  {isSorted ? <Arrow aria-hidden="true" /> : null}
                </button>
              </th>
            )
          })}
          <th scope="col">Files</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Row key={row.job.id} row={row} keepFilesDays={keepFilesDays} />
        ))}
      </tbody>
    </table>
  </div>
)
