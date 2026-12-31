import { Button } from '@components/common/Button'
import { button } from '@components/common/button.css'
import { NOTICES_ID } from '@components/notices/NoticesDrawer'
import { FinishButton } from '@components/topBar/FinishButton'
import { LinkForm } from '@components/topBar/LinkForm'
import { RunProgress } from '@components/topBar/RunProgress'
import { StatusLine } from '@components/topBar/StatusLine'
import * as styles from '@components/topBar/topBar.css'
import { useRefresh } from '@hooks/useJobAction'
import { useMarkGlide } from '@hooks/useMarkGlide'
import { useOverview } from '@hooks/useOverview'
import { PATHS } from '@routes/paths'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { hiddenText, pill, pills } from '@styles/layout.css'
import { cx } from '@utils/cn'
import React, { useRef } from 'react'
import { NavLink, useLocation } from 'react-router'

const PAGES = [
  { path: PATHS.home, title: 'Home' },
  { path: PATHS.settings, title: 'Settings' },
  { path: PATHS.usage, title: 'Token use' },
]

const openSheet = async () => {
  const { again } = await api.openSheet()

  showToast(
    again
      ? 'Your Google Sheet is open. Click cell A1 and press ⌘V to update it.'
      : 'A new Google Sheet is open. Press ⌘V to paste your applications. To reuse that sheet, put its link in Settings.',
    false,
  )
}

export const TopBar: React.FC = () => {
  const { overview } = useOverview()
  const refresh = useRefresh()
  const { pathname } = useLocation()
  const pagesRef = useRef<HTMLElement>(null)
  const unread = overview?.notices.filter(({ seen }) => !seen).length ?? 0

  useMarkGlide(pagesRef, pathname)

  return (
    <header className={styles.topBar}>
      <h1 className={hiddenText}>Job applications</h1>
      <nav ref={pagesRef} className={pills} aria-label="Pages">
        {PAGES.map(({ path, title }) => (
          <NavLink key={path} className={pill} to={path} end>
            {title}
          </NavLink>
        ))}
      </nav>
      <div className={styles.tools}>
        {overview?.auto ? (
          <Button
            tone="go"
            onPress={async () => {
              await api.stopSending()
              showToast('Automatic sending is off', false)
              await refresh()
            }}
          >
            Stop sending
          </Button>
        ) : null}
        <LinkForm />
        <Button onPress={openSheet}>Google Sheet</Button>
        <button
          type="button"
          className={cx(button, unread > 0 && styles.unread)}
          popoverTarget={NOTICES_ID}
        >
          {unread > 0 ? `Notifications (${unread})` : 'Notifications'}
        </button>
        <FinishButton />
      </div>
      <StatusLine />
      <RunProgress />
    </header>
  )
}
