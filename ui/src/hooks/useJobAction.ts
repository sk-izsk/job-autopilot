import type { JobAction } from '@app-types/api'
import { api, overviewQuery } from '@services/api'
import { useQueryClient } from '@tanstack/react-query'

export const useRefresh = () => {
  const queryClient = useQueryClient()

  return () => queryClient.invalidateQueries({ queryKey: overviewQuery.queryKey })
}

/** Does one thing with a job and shows the result, also when the program refused it. */
export const useJobAction = (id: number) => {
  const refresh = useRefresh()

  return async (action: JobAction, body?: object) => {
    try {
      await api.jobAction(id, action, body)
    } finally {
      await refresh()
    }
  }
}
