import * as styles from '@components/appLayout.css'
import { ErrorBoundary } from '@components/common/ErrorBoundary'
import { KeysDialog } from '@components/dialogs/KeysDialog'
import { LinksDialog } from '@components/dialogs/LinksDialog'
import { SheetDialog } from '@components/dialogs/SheetDialog'
import { NoticesDrawer } from '@components/notices/NoticesDrawer'
import { TopBar } from '@components/topBar/TopBar'
import { useCardTilt } from '@hooks/useCardTilt'
import { useMagneticButtons } from '@hooks/useMagneticButtons'
import { usePageChange } from '@hooks/usePageChange'
import { useShortcuts } from '@hooks/useShortcuts'
import { useTapSound } from '@hooks/useTapSound'
import { useToastStore } from '@stores/toastStore'
import type { PropsWithChildren } from 'react'
import React, { useRef } from 'react'
import { useLocation } from 'react-router'

export const AppLayout: React.FC<PropsWithChildren> = ({ children }) => {
  const { pathname, state } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const toast = useToastStore((state) => state.text)

  usePageChange(pathname, state?.focus, mainRef)
  useMagneticButtons()
  useCardTilt()
  useTapSound()
  useShortcuts()

  return (
    <div className={styles.page}>
      <TopBar />
      <main ref={mainRef} className={styles.main} tabIndex={-1}>
        {/* A screen that fails must not take Stop sending away with it. */}
        <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
      </main>
      <NoticesDrawer />
      <LinksDialog />
      <SheetDialog />
      <KeysDialog />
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
