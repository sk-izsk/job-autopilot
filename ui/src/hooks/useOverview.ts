import type { Job } from '@app-types/api'
import { useToday } from '@hooks/useClock'
import { overviewQuery } from '@services/api'
import { useListStore } from '@stores/listStore'
import { useProgramStore } from '@stores/programStore'
import { useQuery } from '@tanstack/react-query'
import { getComplete } from '@utils/jobs'

const NO_JOBS: Job[] = []

export const useOverview = () => {
  const isClosed = useProgramStore((state) => state.isClosed)
  const { data, error } = useQuery({ ...overviewQuery, enabled: !isClosed })

  return { overview: data, jobs: data?.jobs ?? NO_JOBS, error, isClosed }
}

export const useCompleteJobs = () => {
  const { jobs } = useOverview()
  const day = useListStore((state) => state.day)
  const today = useToday()

  return getComplete(jobs, day, today)
}
