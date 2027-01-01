import type {
  Apify,
  Engine,
  Job,
  JobAction,
  LinkResult,
  Overview,
  Run,
  ScoredJob,
  Settings,
  SettingsChange,
  Usage,
  WaitingLink,
} from '@app-types/api'
import { queryOptions } from '@tanstack/react-query'

/** The program answered, but said no. Without a code the program is gone. */
export class ApiError extends Error {
  code: number
  /** The other job that is in the way. */
  jobId?: number

  constructor(message: string, code: number, jobId?: number) {
    super(message)
    this.code = code
    this.jobId = jobId
  }
}

const request = async <Result>(path: string, body?: object): Promise<Result> => {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-token': window.TOKEN, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  const data = await response.json()

  if (!response.ok) {
    throw new ApiError(data.error, response.status, data.jobId)
  }

  return data
}

export const api = {
  jobAction: (id: number, action: JobAction, body: object = {}) =>
    request<Job>(`/api/jobs/${id}/${action}`, body),
  start: (run: Run, again = false) => request<{ notes: string[] }>('/api/start', { run, again }),
  saveSettings: (change: SettingsChange) => request<Settings>('/api/settings', change),
  // The program splits the text, because only it knows which comma belongs to a link.
  addLinks: (urls: string) => request<LinkResult>('/api/link', { urls }),
  sendAll: (ids: number[]) =>
    request<{ sending: number; failed: string[] }>('/api/send-all', { ids }),
  writeJobs: (ids: number[]) =>
    request<{ writing: number; failed: string[] }>('/api/write', { ids }),
  cancel: () => request('/api/cancel', {}),
  stopSending: () => request('/api/auto-off', {}),
  readNotices: () => request('/api/notices', {}),
  clearNotices: () => request('/api/notices', { clear: true }),
  keepNotice: (text: string, jobId?: number) => request('/api/notices', { text, jobId }),
  useApify: (on: boolean) => request('/api/use-apify', { on }),
  useApifyToken: (token: number) => request('/api/apify-token', { token }),
  openSheet: () => request<{ again: boolean }>('/api/sheet', {}),
  finish: (force = false) => request('/api/finish', force ? { force } : {}),
}

export const overviewQuery = queryOptions({
  queryKey: ['jobs'],
  queryFn: () => request<Overview>('/api/jobs'),
  refetchInterval: 3000,
  refetchIntervalInBackground: true,
})

export const extensionQuery = queryOptions({
  queryKey: ['extension'],
  queryFn: () => request<{ code: string; folder: string }>('/api/extension'),
  staleTime: Infinity,
})

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: () => request<Settings>('/api/settings'),
})

export const scoredQuery = queryOptions({
  queryKey: ['scored'],
  queryFn: () => request<{ jobs: ScoredJob[]; waiting?: WaitingLink[] }>('/api/scored'),
  // A waiting link gets its score while you look.
  refetchInterval: ({ state }) => (state.data?.waiting?.length ? 5000 : false),
})

export const postingQuery = (id: number) =>
  queryOptions({
    queryKey: ['posting', id],
    queryFn: () => request<{ description: string }>(`/api/scored/${id}`),
  })

export const modelsQuery = queryOptions({
  queryKey: ['models'],
  queryFn: () => request<{ engines: Engine[] }>('/api/models'),
})

export const apifyQuery = queryOptions({
  queryKey: ['apify'],
  queryFn: () => request<Apify>('/api/apify'),
})

export const usageQuery = (days: number) =>
  queryOptions({
    queryKey: ['usage', days],
    queryFn: () => request<Usage>(`/api/usage?days=${days}`),
    refetchInterval: 15_000,
  })
