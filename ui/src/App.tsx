import { AppLayout } from '@components/AppLayout'
import { ErrorBoundary } from '@components/common/ErrorBoundary'
import { AppRoutes } from '@routes/AppRoutes'
import { createQueryClient } from '@services/queryClient'
import { QueryClientProvider } from '@tanstack/react-query'
import '@styles/global.css'
import { useState } from 'react'
import { HashRouter } from 'react-router'

const App = () => {
  const [queryClient] = useState(createQueryClient)

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <HashRouter>
          <AppLayout>
            <AppRoutes />
          </AppLayout>
        </HashRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

export default App
