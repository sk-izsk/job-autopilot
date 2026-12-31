import { makeJob } from '@tests/fakeProgram'
import {
  countNeedsYou,
  getBoardOrder,
  getNextJob,
  sortStages,
  getGroupTitle,
  getJobActions,
  getOpenDays,
  groupJobs,
  GROUPS,
  isOnDay,
} from '@utils/jobs'
import { describe, expect, it } from 'vitest'

const TODAY = '2026-12-30'

describe('the groups', () => {
  it.each([
    ['needs_you', 'Needs your answer'],
    ['your_turn', 'Finish in the browser'],
    ['ready', 'Ready to review'],
    ['manual', 'Apply yourself'],
    ['needs_jd', 'Needs the job description'],
    ['approved', 'Sending'],
    ['submitting', 'Sending'],
    ['preparing', 'Being written'],
    ['unconfirmed', 'Check if it went through'],
    ['failed', 'Problems'],
    ['submitted', 'Applied'],
    ['something_new', 'Other'],
  ])('puts %s in "%s"', (status, title) => {
    expect(getGroupTitle(makeJob({ status }))).toBe(title)
  })

  it('leaves a ready job without a form for you', () => {
    expect(getGroupTitle(makeJob({ canSubmit: false }))).toBe('Apply yourself')
  })

  it('keeps the fixed order and shows an unknown status last', () => {
    const jobs = ['something_new', 'submitted', 'needs_you'].map((status, id) =>
      makeJob({ id, status, day: TODAY }),
    )

    expect(groupJobs(jobs, [], null, TODAY).map(({ title }) => title)).toEqual([
      GROUPS[0].title,
      'Applied',
      'Other',
    ])
  })

  it('searches every day, every word, without accents', () => {
    const jobs = [
      makeJob({ id: 1, company: 'Société Générale', day: '2026-01-01' }),
      makeJob({ id: 2, company: 'Otter Maps', day: TODAY }),
    ]
    const find = (...words: string[]) =>
      groupJobs(jobs, words, null, TODAY).flatMap((group) => group.jobs.map(({ id }) => id))

    expect(find('societe', 'engineer')).toEqual([1])
    expect(find('societe', 'plumber')).toEqual([])
    expect(find('review')).toEqual([1, 2])
  })
})

describe('the board', () => {
  const statuses = [...GROUPS.flatMap(({ places }) => places), 'something_new']
  const jobs = statuses.map((status, id) => makeJob({ id, status, day: TODAY }))

  it('has a column for every status, also for one it does not know', () => {
    const ids = getBoardOrder(jobs, [], null, TODAY).map(({ id }) => id)

    expect(ids.toSorted((a, b) => a - b)).toEqual(jobs.map(({ id }) => id))
  })

  it('counts what needs you', () => {
    expect(countNeedsYou(jobs, null, TODAY)).toBe(6)
  })
})

describe('the days', () => {
  it('shows work that is going on whatever the day', () => {
    for (const status of ['your_turn', 'approved', 'submitting', 'preparing']) {
      expect(isOnDay({ status, day: '2026-01-01' }, null, TODAY)).toBe(true)
    }

    expect(isOnDay({ status: 'ready', day: '2026-01-01' }, null, TODAY)).toBe(false)
    expect(isOnDay({ status: 'ready', day: '2026-01-01' }, '', TODAY)).toBe(true)
  })

  it('counts unfinished jobs from other days, the newest day first', () => {
    const jobs = [
      makeJob({ day: '2026-12-01' }),
      makeJob({ day: '2026-12-05' }),
      makeJob({ day: '2026-12-05', status: 'submitted' }),
      makeJob({ day: TODAY }),
    ]

    expect(getOpenDays(jobs, null, TODAY)).toEqual([
      { day: '2026-12-05', count: 1 },
      { day: '2026-12-01', count: 1 },
    ])
  })
})

it('puts a column that your saved order does not know at the end', () => {
  const order = ['Applied', 'Ready', 'Needs you', 'On its way', 'Saved for later']

  expect(sortStages(order).map(({ title }) => title)).toEqual([...order, 'Skipped'])
})

describe('getNextJob', () => {
  const order = ['needs_you', 'ready', 'preparing', 'submitted', 'dismissed'].map((status, id) =>
    makeJob({ id, status }),
  )

  it('passes over jobs that are on their way, applied or saved for later', () => {
    expect(order.map(({ id }) => getNextJob(order, id)?.id)).toEqual([1, 0, 0, 0, 0])
    expect(getNextJob(order.slice(1), 1)).toBeUndefined()
  })
})

describe('getJobActions', () => {
  const getOffered = (status: string, part = {}) => {
    const can = getJobActions(makeJob({ status, ...part }))

    return (Object.keys(can) as (keyof typeof can)[]).filter((name) =>
      [
        'approve',
        'reopen',
        'applied',
        'later',
        'later',
        'skip',
        'retry',
        'recruiter',
        'outcome',
      ].includes(name)
        ? can[name]
        : false,
    )
  }

  it.each([
    ['needs_you', ['recruiter', 'applied', 'later', 'skip']],
    ['your_turn', ['recruiter', 'applied', 'later', 'skip']],
    ['ready', ['approve', 'recruiter', 'applied', 'later', 'skip', 'retry']],
    ['manual', ['recruiter', 'applied', 'later', 'skip']],
    ['needs_jd', ['recruiter', 'applied', 'later', 'skip']],
    ['approved', []],
    ['submitting', []],
    ['preparing', []],
    // It may be sent already, so there is no way to simply send it again.
    ['unconfirmed', ['reopen', 'recruiter', 'applied', 'later', 'skip']],
    ['failed', ['recruiter', 'applied', 'later', 'skip', 'retry']],
    ['submitted', ['outcome', 'recruiter']],
    ['dismissed', ['applied', 'skip', 'retry']],
    ['skipped', ['applied', 'later', 'retry']],
    ['something_new', ['recruiter', 'applied', 'later', 'skip']],
  ])('offers the right things for %s', (status, offered) => {
    expect(getOffered(status).toSorted()).toEqual(offered.toSorted())
  })

  it('cannot approve a job without a form', () => {
    expect(getOffered('ready', { canSubmit: false })).not.toContain('approve')
  })

  it.each(['sent', 'sending', 'unknown'])(
    'has no Send button for an email that is %s',
    (emailStatus) => {
      const can = getJobActions(makeJob({ status: 'submitted', emailStatus }))

      expect(can.sendEmail).toBe(false)
      expect(can.recruiter).toBe(false)
    },
  )
})
