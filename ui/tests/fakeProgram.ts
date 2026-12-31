import type { Job, Overview, Question, Settings } from '@app-types/api'
import { getToday } from '@utils/dates'
import { vi } from 'vitest'

export const makeQuestion = (part: Partial<Question> = {}): Question => ({
  key: 'name',
  label: 'Full name',
  type: 'text',
  required: true,
  value: '',
  ...part,
})

export const makeJob = (part: Partial<Job> = {}): Job => ({
  id: 7,
  day: getToday(),
  url: 'https://jobs.example.com/7',
  title: 'Frontend engineer',
  company: 'Otter Maps',
  score: 80,
  status: 'ready',
  formUrl: 'https://apply.example.com/7',
  canSubmit: true,
  agreements: [],
  files: ['resume.pdf'],
  questions: [],
  ...part,
})

export const SETTINGS: Settings = {
  limit: 20,
  profiles: ['engineering'],
  minScore: 65,
  usRemote: true,
  sheetUrl: '',
  send: 'ask',
  simple: { engine: 'claude', model: 'opus', effort: 'high' },
  advanced: false,
  steps: {
    writing: { engine: 'claude', model: 'opus', effort: 'high', backup: null },
    ranking: { engine: 'codex', model: 'typed-by-hand', effort: '', backup: null },
  },
  easyBackup: null,
  stepNames: { writing: 'Writing', ranking: 'Full scoring' },
  recent: 0,
  waiting: { engineering: { fresh: 3 } },
  scored: [
    { profile: 'engineering', score: 70, own: null, us: false },
    { profile: 'engineering', score: 60, own: null, us: false },
    { profile: 'support', score: 90, own: null, us: false },
  ],
}

export const ENGINES = [
  {
    name: 'claude',
    installed: true,
    models: [
      { id: 'opus', efforts: ['low', 'medium', 'high'] },
      { id: 'haiku', efforts: [] },
    ],
  },
  { name: 'codex', installed: true, models: [{ id: 'gpt', efforts: ['low', 'medium'] }] },
  { name: 'gemini', installed: false, models: [] },
]

type Answer = (body: Record<string, unknown>) => unknown

/** Stands in for the program. `posts` has every request that changes something. */
export const startFakeProgram = (jobs: Job[] = [], part: Partial<Overview> = {}) => {
  const overview: Overview = {
    practice: false,
    auto: false,
    running: false,
    notices: [],
    jobs,
    ...part,
  }
  const answers: Record<string, Answer> = {
    '/api/jobs': () => overview,
    '/api/settings': (body) => ({ ...SETTINGS, ...body }),
    '/api/scored': () => ({ jobs: [] }),
    '/api/models': () => ({ engines: ENGINES }),
    '/api/usage?days=1': () => ({ steps: [], days: [] }),
    '/api/apify': () => ({ on: false, tokens: [] }),
  }
  const posts: { path: string; body: Record<string, unknown> }[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, options: RequestInit) => {
      const body = options.body ? JSON.parse(String(options.body)) : {}

      if (options.method === 'POST') {
        posts.push({ path, body })
      }

      try {
        return Response.json((await answers[path]?.(body)) ?? {})
      } catch (error) {
        const { message, code = 400 } = error as Error & { code?: number }

        return Response.json({ error: message }, { status: code })
      }
    }),
  )

  return {
    overview,
    posts,
    answer: (path: string, reply: Answer) => {
      answers[path] = reply
    },
    getPosts: (path: string) => posts.filter((post) => post.path === path),
  }
}
