import { QueryClient } from '@tanstack/react-query'

// The program runs on this Mac, so being offline does not matter. The default would hold a request
// back and send it later by itself, and an application must never be sent later or twice.
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', retry: false, refetchOnWindowFocus: false },
      mutations: { networkMode: 'always', retry: false },
    },
  })
