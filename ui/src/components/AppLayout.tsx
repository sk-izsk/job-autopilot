import * as styles from '@components/appLayout.css'
import { ErrorBoundary } from '@components/common/ErrorBoundary'
import { JobList } from '@components/jobList/JobList'
import { NoticesDrawer } from '@components/notices/NoticesDrawer'
import { TopBar } from '@components/topBar/TopBar'
import { PATHS } from '@routes/paths'
import { useToastStore } from '@stores/toastStore'
import { cx } from '@utils/cn'
import type { PropsWithChildren } from 'react'
import React from 'react'
import { useLocation } from 'react-router'

export const AppLayout: React.FC<PropsWithChildren> = ({ children }) => {
  const { pathname } = useLocation()
  const toast = useToastStore((state) => state.text)
  const isAlone = pathname === PATHS.settings

  return (
    <div className={cx(styles.page, isAlone && styles.alone)}>
      <TopBar />
      {isAlone ? null : <JobList />}
      {/* A new page starts at its top. */}
      <main key={pathname} className={styles.main}>
        {/* A screen that fails must not take Stop sending away with it. */}
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
      <NoticesDrawer />
      <div className={styles.toast} role="alert">
        {toast}
      </div>
    </div>
  )
}
