import type {
  Apify,
  Engine,
  Job,
  JobAction,
  LinkResult,
  Overview,
  Run,
  Settings,
  SettingsChange,
  Usage,
} from '@app-types/api'
import { queryOptions } from '@tanstack/react-query'

/** The program answered, but said no. Without a code the program is gone. */
export class ApiError extends Error {
  code: number

  constructor(message: string, code: number) {
    super(message)
    this.code = code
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
    throw new ApiError(data.error, response.status)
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
  stopSending: () => request('/api/auto-off', {}),
  readNotices: () => request('/api/notices', {}),
  clearNotices: () => request('/api/notices', { clear: true }),
  keepNotice: (text: string) => request('/api/notices', { text }),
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

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: () => request<Settings>('/api/settings'),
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
