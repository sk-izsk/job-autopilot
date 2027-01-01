import type { Job, JobStatus } from '@app-types/api'
import { toPlain } from '@utils/text'

export const GROUPS: { title: string; places: JobStatus[] }[] = [
  { title: 'Needs your answer', places: ['needs_you'] },
  { title: 'Finish in the browser', places: ['your_turn'] },
  { title: 'Ready to review', places: ['ready'] },
  { title: 'Apply yourself', places: ['manual'] },
  { title: 'Needs the job description', places: ['needs_jd'] },
  { title: 'Sending', places: ['approved', 'submitting'] },
  { title: 'Being written', places: ['preparing'] },
  { title: 'Check if it went through', places: ['unconfirmed'] },
  { title: 'Problems', places: ['failed'] },
  { title: 'Applied', places: ['submitted'] },
  { title: 'Saved for later', places: ['dismissed'] },
  { title: 'Skipped', places: ['skipped'] },
]
const OTHER = 'Other'

/** The columns of the board, also there when empty so you can drop a job on them. A status this page does not know yet is for you to look at. */
export const STAGES: { title: string; empty: string; groups: string[] }[] = [
  {
    title: 'Needs you',
    empty: 'Nothing is waiting for you.',
    groups: [
      'Needs your answer',
      'Finish in the browser',
      'Needs the job description',
      'Check if it went through',
      'Problems',
      OTHER,
    ],
  },
  {
    title: 'Ready',
    empty: 'Nothing to review yet.',
    groups: ['Ready to review', 'Apply yourself'],
  },
  {
    title: 'On its way',
    empty: 'Nothing is being written or sent.',
    groups: ['Sending', 'Being written'],
  },
  { title: 'Applied', empty: 'Nothing sent on this day yet.', groups: ['Applied'] },
  {
    title: 'Saved for later',
    empty: 'Nothing saved from this day.',
    groups: ['Saved for later'],
  },
  { title: 'Skipped', empty: 'Nothing skipped on this day.', groups: ['Skipped'] },
]

/** A written job without a form the program can fill is yours to send. */
export const isByHand = ({ status, canSubmit }: Pick<Job, 'status' | 'canSubmit'>) =>
  status === 'manual' || (status === 'ready' && !canSubmit)

export const getPlace = (job: Pick<Job, 'status' | 'canSubmit'>) =>
  isByHand(job) ? 'manual' : job.status

export const getGroupTitle = (job: Pick<Job, 'status' | 'canSubmit'>) => {
  const place = getPlace(job)

  return GROUPS.find(({ places }) => places.some((status) => status === place))?.title ?? OTHER
}

/** `null` follows today and an empty text is every day. */
export type Day = string | null

// Work that is going on right now shows whatever the day.
const GOING_ON = ['your_turn', 'approved', 'submitting', 'preparing']

export const isOnDay = (job: Pick<Job, 'status' | 'day'>, day: Day, today: string) =>
  day === '' || !job.day || job.day === (day ?? today) || GOING_ON.includes(job.status)

const matches = (job: Job, title: string, words: string[]) => {
  const text = toPlain([job.title, job.company, job.location, title].join(' '))

  return words.every((word) => text.includes(word))
}

/** The groups with jobs in them, in their fixed order. A search looks through every day. */
export const groupJobs = (jobs: Job[], words: string[], day: Day, today: string) => {
  const byTitle = Map.groupBy(
    jobs.filter((job) => words.length > 0 || isOnDay(job, day, today)),
    getGroupTitle,
  )

  return [...GROUPS.map(({ title }) => title), OTHER].flatMap((title) => {
    const found = (byTitle.get(title) ?? []).filter((job) => matches(job, title, words))

    return found.length > 0 ? [{ title, jobs: found }] : []
  })
}

export const getOpenDays = (jobs: Job[], day: Day, today: string) => {
  const counts = new Map<string, number>()

  for (const job of jobs) {
    if (
      job.day &&
      !isOnDay(job, day, today) &&
      !['submitted', 'dismissed', 'skipped'].includes(job.status)
    ) {
      counts.set(job.day, (counts.get(job.day) ?? 0) + 1)
    }
  }

  return [...counts]
    .map(([name, count]) => ({ day: name, count }))
    .sort((a, b) => b.day.localeCompare(a.day))
}

export const getComplete = (jobs: Job[], day: Day, today: string) =>
  jobs.filter((job) => job.complete && isOnDay(job, day, today))

export const countPlaces = (jobs: Job[], day: Day, today: string, ...places: JobStatus[]) =>
  jobs.filter(
    (job) => isOnDay(job, day, today) && places.some((status) => status === getPlace(job)),
  ).length

/** The same number as in the first column of the board. */
export const countNeedsYou = (jobs: Job[], day: Day, today: string) =>
  jobs.filter((job) => isOnDay(job, day, today) && STAGES[0].groups.includes(getGroupTitle(job)))
    .length

/** The employer takes applications by email, and the email is written. A found recruiter is not that. */
export const isByEmail = (job: Job) => isByHand(job) && Boolean(job.email_to) && !job.contact

/** What a job offers in its state. */
export const getJobActions = (job: Job) => {
  const { status, canSubmit, emailStatus } = job
  const is = (...list: JobStatus[]) => list.some((name) => name === status)
  const hasResume = job.files.includes('resume.pdf')
  const hasSkillQuestions = Boolean(job.gap_questions?.length)
  const isMoving = is('approved', 'submitting', 'preparing')

  return {
    // The program is busy with this job, so there is nothing to do but wait.
    wait: isMoving,
    applyByHand: isByHand(job),
    approve: is('ready') && canSubmit,
    reopen: is('unconfirmed') && canSubmit,
    openForm: is('unconfirmed'),
    ownBrowser:
      (Boolean(job.youSubmit) && is('ready', 'your_turn', 'unconfirmed')) ||
      Boolean(job.message?.startsWith('The site refused this window')),
    questions: job.questions.length > 0 && is('ready', 'manual', 'your_turn', 'unconfirmed'),
    description: is('needs_jd'),
    skillQuestions: is('needs_you') && hasSkillQuestions,
    continueAnyway: is('needs_you') && !hasSkillQuestions,
    addExperience: is('ready') && hasSkillQuestions,
    outcome: is('submitted'),
    documents: hasResume,
    recruiter:
      hasResume &&
      !isMoving &&
      !is('dismissed', 'skipped') &&
      !['sent', 'sending', 'unknown'].includes(emailStatus ?? ''),
    sendEmail: !['sent', 'sending', 'unknown'].includes(emailStatus ?? ''),
    applied: !isMoving && !is('submitted'),
    later: !isMoving && !is('submitted', 'dismissed'),
    skip: !isMoving && !is('submitted', 'skipped'),
    delete: !isMoving && !is('your_turn') && emailStatus !== 'sending',
    restore: is('dismissed', 'skipped') && Boolean(job.canRestore),
    retry: is('failed', 'ready', 'dismissed', 'skipped'),
  }
}

/** What letting go of a job over a column does. Without one the job has a step of its own to finish first. */
export const getDropAction = (job: Job, stage: string) => {
  const can = getJobActions(job)

  if (stage === 'Skipped') {
    return can.skip ? 'skip' : null
  }

  if (stage === 'Saved for later') {
    return can.later ? 'later' : null
  }

  return can.restore && ['Needs you', 'Ready'].includes(stage) ? 'restore' : null
}

/** For a job you send yourself the page has its own steps, so the program's opening line goes. */
export const getMessage = (job: Job) =>
  isByHand(job)
    ? (job.message ?? '').replace(
        /^You submit this one:[^.]*\.( Open the application page below, your documents are ready\.)?\s*/,
        '',
      )
    : (job.message ?? '')

/** A column that was added after you moved them comes last. */
export const sortStages = (columns: string[]) => {
  const getIndex = ({ title }: { title: string }) =>
    columns.includes(title) ? columns.indexOf(title) : columns.length

  return STAGES.toSorted((a, b) => getIndex(a) - getIndex(b))
}

/** The next job you can do something for. After the last one it starts again at the first. */
export const getNextJob = (order: Job[], jobId: number) => {
  const index = order.findIndex(({ id }) => id === jobId)
  const isYours = (job: Job) =>
    STAGES.slice(0, 2).some(({ groups }) => groups.includes(getGroupTitle(job)))

  return [...order.slice(index + 1), ...order.slice(0, Math.max(index, 0))].find(isYours)
}

/** The jobs in the order of the board, to go from one to the next. */
export const getBoardOrder = (
  jobs: Job[],
  words: string[],
  day: Day,
  today: string,
  stages = STAGES,
) => {
  const groups = groupJobs(jobs, words, day, today)

  return stages.flatMap((stage) =>
    stage.groups.flatMap((title) => groups.find((group) => group.title === title)?.jobs ?? []),
  )
}
