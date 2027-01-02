import type { Job } from '@app-types/api'
import { addDays } from '@utils/dates'
import { getGroupTitle } from '@utils/jobs'
import { toPlain } from '@utils/text'

export const NO_ANSWER = 'Applied, no answer yet'
export const OUTCOMES = ['Interview', 'Offer', 'Rejected', 'Withdrawn']
const FOLLOW_UP_DAYS = 7

export const SCORES = [
  { title: '90 and up', from: 90, to: Infinity },
  { title: '80 to 89', from: 80, to: 89 },
  { title: '70 to 79', from: 70, to: 79 },
  { title: '60 to 69', from: 60, to: 69 },
  { title: 'Below 60', from: -Infinity, to: 59 },
]

/** An empty text lets everything through. */
export const NO_FILTERS = { outcome: '', score: '', source: '' }
export type Filters = typeof NO_FILTERS

export const COLUMNS = [
  { key: 'company', title: 'Company' },
  { key: 'title', title: 'Role' },
  { key: 'outcome', title: 'Status' },
  { key: 'appliedDay', title: 'Applied' },
  { key: 'foundDay', title: 'Found' },
  { key: 'followUp', title: 'Follow up' },
  { key: 'score', title: 'Score' },
  { key: 'source', title: 'Source' },
] as const

export interface Sort {
  key: (typeof COLUMNS)[number]['key']
  isDown: boolean
}

const toRow = (job: Job, appliedOn: string) => {
  const appliedDay = new Date(appliedOn).toLocaleDateString('en-CA')

  return {
    job,
    company: job.company,
    title: job.title,
    outcome: job.outcome || NO_ANSWER,
    // Where the job is now, when that is not simply applied.
    place: job.status === 'submitted' ? '' : getGroupTitle(job),
    appliedOn,
    appliedDay,
    foundDay: job.foundOn ?? '',
    followUp: job.outcome ? '' : addDays(appliedDay, FOLLOW_UP_DAYS),
    score: job.score ?? ('' as const),
    source: job.source ?? '',
  }
}

export type AppliedRow = ReturnType<typeof toRow>

/** Every job with a date you applied on, whatever its status is now: it may be offered again or its documents may be gone. */
export const getApplied = (jobs: Job[], words: string[], { key, isDown }: Sort) =>
  jobs
    .flatMap((job) => (job.appliedOn ? [toRow(job, job.appliedOn)] : []))
    .filter(({ job, company, title, outcome, place, source }) => {
      const text = toPlain([company, title, job.location, outcome, place, source].join(' '))

      return words.every((word) => text.includes(word))
    })
    .sort((a, b) => {
      const newestFirst = b.appliedOn.localeCompare(a.appliedOn)

      // Empty cells come last in both directions.
      if (a[key] === '' || b[key] === '') {
        return Number(a[key] === '') - Number(b[key] === '') || newestFirst
      }

      const order = String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true })

      return (isDown ? -order : order) || newestFirst
    })

export const filterApplied = (rows: AppliedRow[], { outcome, score, source }: Filters) => {
  const range = SCORES.find(({ title }) => title === score)

  return rows.filter(
    (row) =>
      (!outcome || row.outcome === outcome) &&
      (!source || row.source === source) &&
      (!range || (row.score !== '' && row.score >= range.from && row.score <= range.to)),
  )
}
