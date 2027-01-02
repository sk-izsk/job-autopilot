export type JobStatus =
  | 'needs_you'
  | 'your_turn'
  | 'ready'
  | 'manual'
  | 'needs_jd'
  | 'approved'
  | 'submitting'
  | 'preparing'
  | 'unconfirmed'
  | 'failed'
  | 'submitted'
  | 'dismissed'
  | 'skipped'

export interface Question {
  key: string
  label: string
  help?: string
  type: string
  required: boolean
  options?: string[] | null
  value: string
  why?: string
  last?: { answer: string; from: string } | null
}

export interface Contact {
  name: string
  title: string
  checked?: boolean
  linkedin?: string | null
}

export interface Job {
  id: number
  day?: string | null
  url: string
  title: string
  company: string
  location?: string | null
  posted?: string | null
  source?: string | null
  score?: number | null
  // Text the program may add a new value to. Such a job is shown, never hidden.
  status: JobStatus | (string & {})
  message?: string | null
  // Saved for later, and it can go back to where it was.
  canRestore?: boolean
  emailStatus?: string | null
  outcome?: string | null
  // The moment you applied, in UTC. It stays when the job is offered again or its documents are deleted.
  appliedOn?: string | null
  // The day a search found it.
  foundOn?: string | null
  gap_block?: string | null
  gap_questions?: string[] | null
  gap_found?: (string | null)[] | null
  trap?: string | null
  pivot?: string | null
  note?: string | null
  cover_text?: string | null
  email_to?: string | null
  email_subject?: string | null
  email_body?: string | null
  contact?: Contact | null
  handoff?: string | null
  pages?: number | null
  looking?: boolean
  formUrl?: string | null
  // The site blocks the program, so only you can open its form.
  refused?: boolean
  canSubmit: boolean
  captcha?: boolean
  youSubmit?: boolean
  complete?: boolean
  agreements: string[]
  files: string[]
  questions: Question[]
}

export interface Progress {
  text: string
  done: number
  total: number
  pct: number
  at?: number
  began?: number
  since?: number
}

export interface Notice {
  id: number
  at: string
  text: string
  job_id: number | null
  seen: number
}

export interface Overview {
  practice: boolean
  auto: boolean
  running: boolean
  // You cancelled the run, and its last step is closing.
  cancelling?: boolean
  progress?: Progress | null
  notices: Notice[]
  // Documents are deleted after this many days.
  keepFilesDays?: number
  jobs: Job[]
}

export type Run = 'full' | 'write' | 'older' | 'links'
export type SendMode = 'ask' | 'auto' | 'practice'
export type EngineName = 'claude' | 'codex' | 'gemini' | 'opencode'

export interface AiChoice {
  engine: EngineName
  model: string
  effort: string
}

export interface StepChoice extends AiChoice {
  backup: AiChoice | null
}

export interface Settings {
  limit: number
  profiles: string[]
  minScore: number
  usRemote: boolean
  sheetUrl: string
  send: SendMode
  simple: AiChoice
  advanced: boolean
  steps: Record<string, StepChoice>
  easyBackup: AiChoice | null
  stepNames: Record<string, string>
  ownCutoffs?: Record<string, number> | null
  recent: number
  links?: number
  last?: string
  waiting: Record<string, { fresh: number }>
  scored: { profile: string; score: number; own: number | null; us: boolean }[]
}

/** What the Settings page sends: only the part that changed. An emptied number box is null. */
export type SettingsChange = Partial<
  Omit<Settings, 'limit' | 'minScore' | 'steps'> & {
    limit: number | null
    minScore: number | null
    steps: Record<string, StepChoice>
  }
>

export interface Model {
  id: string
  efforts: string[]
  name?: string
  provider?: string
  free?: boolean
  local?: boolean
  context?: number
}

export interface Engine {
  name: EngineName
  installed: boolean
  models: Model[]
}

export interface UsageNumbers {
  calls: number
  known: number
  input: number | null
  cached: number | null
  output: number | null
  cost: number | null
}

export interface Usage {
  steps: (UsageNumbers & { step: string; engine: EngineName; model: string })[]
  days: (UsageNumbers & { day: string })[]
}

export interface ApifyToken {
  token: number
  inUse: boolean
  left: number
  total: number
  resets: string
  problem?: string
}

export interface Apify {
  on: boolean
  tokens: ApifyToken[]
}

export interface LinkResult {
  added: number
  known: { id: number | null; text: string }[]
  bad: string[]
}

/** A job that got a score but was not written. */
export interface ScoredJob {
  id: number
  day: string
  url: string
  title: string
  company: string
  location?: string | null
  posted?: string | null
  source?: string | null
  score: number
  tier?: string | null
  reason?: string | null
  // Only the first look, not the whole posting.
  quick: boolean
  lowest: number
  // You pasted its link.
  mine: boolean
  // You applied at this company in the last 7 days, for this same job or another one.
  applied?: { day: string; same: boolean } | null
}

/** A link you pasted that has no score yet. Its name is known once the page was read. */
export interface WaitingLink {
  url: string
  title: string
  company: string
}

export type JobAction =
  | 'approve'
  | 'reopen'
  | 'answer'
  | 'jd'
  | 'link'
  | 'recruiter'
  | 'email'
  | 'outcome'
  | 'show'
  | 'applied'
  | 'later'
  | 'skip'
  | 'restore'
  | 'delete'
  | 'retry'
