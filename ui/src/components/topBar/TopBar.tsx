import { Button } from '@components/common/Button'
import { button } from '@components/common/button.css'
import { NOTICES_ID } from '@components/notices/NoticesDrawer'
import { FinishButton } from '@components/topBar/FinishButton'
import { RunProgress } from '@components/topBar/RunProgress'
import { SoundButton } from '@components/topBar/SoundButton'
import { StatusLine } from '@components/topBar/StatusLine'
import { ThemeButton } from '@components/topBar/ThemeButton'
import * as styles from '@components/topBar/topBar.css'
import { useRefresh } from '@hooks/useJobAction'
import { useMarkGlide } from '@hooks/useMarkGlide'
import { useOverview } from '@hooks/useOverview'
import { PATHS } from '@routes/paths'
import { api } from '@services/api'
import { openModal } from '@stores/modalStore'
import { showToast } from '@stores/toastStore'
import { hiddenText, pill, pills } from '@styles/layout.css'
import { cx } from '@utils/cn'
import {
  Bell,
  ChartColumn,
  CircleCheck,
  CircleStop,
  House,
  Keyboard,
  ListChecks,
  Plus,
  Settings,
  Sheet,
} from 'lucide-react'
import React, { useRef } from 'react'
import { NavLink, useLocation } from 'react-router'

const PAGES = [
  { path: PATHS.home, title: 'Home', Icon: House },
  { path: PATHS.scored, title: 'Scored jobs', Icon: ListChecks },
  { path: PATHS.applied, title: 'Applied', Icon: CircleCheck },
  { path: PATHS.settings, title: 'Settings', Icon: Settings },
  { path: PATHS.usage, title: 'Token use', Icon: ChartColumn },
]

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
        {PAGES.map(({ path, title, Icon }) => (
          <NavLink key={path} className={pill} to={path} end>
            <Icon />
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
            <CircleStop />
            Stop sending
          </Button>
        ) : null}
        <Button onPress={() => openModal('links')}>
          <Plus />
          Add job links
        </Button>
        <Button onPress={() => openModal('sheet')}>
          <Sheet />
          Google Sheet
        </Button>
        <button
          type="button"
          className={cx(button, unread > 0 && styles.unread)}
          popoverTarget={NOTICES_ID}
        >
          <Bell />
          {unread > 0 ? `Notifications (${unread})` : 'Notifications'}
        </button>
        <ThemeButton />
        <SoundButton />
        <button
          type="button"
          className={cx(button, styles.iconOnly, styles.keys)}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          onClick={() => openModal('keys')}
        >
          <Keyboard />
        </button>
        <FinishButton />
      </div>
      <StatusLine />
      <RunProgress />
    </header>
  )
}
