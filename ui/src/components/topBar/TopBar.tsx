import { Button } from '@components/common/Button'
import { button } from '@components/common/button.css'
import { NOTICES_ID } from '@components/notices/NoticesDrawer'
import { FinishButton } from '@components/topBar/FinishButton'
import { LinkForm } from '@components/topBar/LinkForm'
import { RunProgress } from '@components/topBar/RunProgress'
import { StatusLine } from '@components/topBar/StatusLine'
import * as styles from '@components/topBar/topBar.css'
import { useRefresh } from '@hooks/useJobAction'
import { useOverview } from '@hooks/useOverview'
import { PATHS } from '@routes/paths'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { cx } from '@utils/cn'
import React from 'react'
import { NavLink } from 'react-router'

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
  const unread = overview?.notices.filter(({ seen }) => !seen).length ?? 0

  return (
    <header className={styles.topBar}>
      <h1>Job applications</h1>
      <StatusLine />
      <LinkForm />
      {overview?.auto ? (
        <Button
          onPress={async () => {
            await api.stopSending()
            showToast('Automatic sending is off', false)
            await refresh()
          }}
        >
          Stop sending
        </Button>
      ) : null}
      <NavLink className={button} to={PATHS.home} end>
        Home
      </NavLink>
      <NavLink className={button} to={PATHS.settings}>
        Settings
      </NavLink>
      <NavLink className={button} to={PATHS.usage}>
        Token use
      </NavLink>
      <Button onPress={openSheet}>Google Sheet</Button>
      <button
        type="button"
        className={cx(button, unread > 0 && styles.unread)}
        popoverTarget={NOTICES_ID}
      >
        {unread > 0 ? `Notifications (${unread})` : 'Notifications'}
      </button>
      <FinishButton />
      <RunProgress />
    </header>
  )
}
