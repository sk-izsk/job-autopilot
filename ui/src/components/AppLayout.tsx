import * as styles from '@components/appLayout.css'
import { ErrorBoundary } from '@components/common/ErrorBoundary'
import { NoticesDrawer } from '@components/notices/NoticesDrawer'
import { TopBar } from '@components/topBar/TopBar'
import { useMagneticButtons } from '@hooks/useMagneticButtons'
import { usePageChange } from '@hooks/usePageChange'
import { useToastStore } from '@stores/toastStore'
import type { PropsWithChildren } from 'react'
import React, { useRef } from 'react'
import { useLocation } from 'react-router'

export const AppLayout: React.FC<PropsWithChildren> = ({ children }) => {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const toast = useToastStore((state) => state.text)

  usePageChange(pathname, mainRef)
  useMagneticButtons()

  return (
    <div className={styles.page}>
      <TopBar />
      <main ref={mainRef} className={styles.main} tabIndex={-1}>
        {/* A screen that fails must not take Stop sending away with it. */}
        <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
      </main>
      <NoticesDrawer />
      <div role="alert">
        {toast ? (
          <div key={toast} className={styles.toast}>
            {toast}
          </div>
        ) : null}
      </div>
    </div>
  )
}
