import { Button } from '@components/common/Button'
import { HoldButton } from '@components/common/HoldButton'
import { button } from '@components/common/button.css'
import * as styles from '@components/notices/notices.css'
import { iconOnly } from '@components/topBar/topBar.css'
import { useRefresh } from '@hooks/useJobAction'
import { useNoticeToast } from '@hooks/useNoticeToast'
import { useOverview } from '@hooks/useOverview'
import { getJobPath } from '@routes/paths'
import { api } from '@services/api'
import { dim } from '@styles/layout.css'
import { cx } from '@utils/cn'
import { formatNoticeTime } from '@utils/dates'
import { Trash2, X } from 'lucide-react'
import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router'

export const NOTICES_ID = 'notices'

/** A popover closes with Escape and gives the focus back by itself. */
export const NoticesDrawer: React.FC = () => {
  const { overview, jobs } = useOverview()
  const refresh = useRefresh()
  const navigate = useNavigate()
  const drawerRef = useRef<HTMLElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const notices = overview?.notices ?? []

  useNoticeToast(overview?.notices, isOpen)

  // They count as read once you close the drawer, so the new ones stay marked while you read.
  const toggle = async ({ newState }: { newState: string }) => {
    setIsOpen(newState === 'open')

    if (newState === 'closed') {
      await api.readNotices().catch(() => undefined)
      await refresh()
    }
  }

  return (
    <aside
      ref={drawerRef}
      id={NOTICES_ID}
      className={styles.drawer}
      popover="auto"
      aria-label="Notifications"
      onToggle={(event) => void toggle(event)}
    >
      <div className={styles.head}>
        <h2>Notifications</h2>
        {notices.length > 0 ? (
          <HoldButton
            onConfirm={async () => {
              await api.clearNotices()
              await refresh()
            }}
          >
            <Trash2 />
            Hold to clear all
          </HoldButton>
        ) : null}
        <button
          type="button"
          className={cx(button, iconOnly)}
          popoverTarget={NOTICES_ID}
          aria-label="Close"
          title="Close"
        >
          <X />
        </button>
      </div>
      <ul className={styles.list}>
        {notices.map(({ id, at, text, seen, job_id: jobId }) => (
          <li key={id} className={cx(styles.notice, !seen && styles.unread)}>
            <small className={styles.time}>
              {formatNoticeTime(at)}
              {seen ? '' : ', new'}
            </small>
            {text}
            {jobId !== null && jobs.some((job) => job.id === jobId) ? (
              <div>
                <Button
                  tone="small"
                  onPress={() => {
                    drawerRef.current?.hidePopover()
                    void navigate(getJobPath(jobId))
                  }}
                >
                  Open the job
                </Button>
              </div>
            ) : null}
          </li>
        ))}
        {notices.length === 0 ? (
          <li className={dim}>Nothing yet. Alerts from searches and applications stay here.</li>
        ) : null}
      </ul>
    </aside>
  )
}
