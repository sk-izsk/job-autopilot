import type { Job } from '@app-types/api'
import { HoldButton } from '@components/common/HoldButton'
import { button } from '@components/common/button.css'
import * as styles from '@components/job/sendAll.css'
import { useRefresh } from '@hooks/useJobAction'
import { useCompleteJobs, useOverview } from '@hooks/useOverview'
import { getJobPath, PATHS } from '@routes/paths'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { card, dim, pick, row, toggle, warning } from '@styles/layout.css'
import { cx } from '@utils/cn'
import { getHost } from '@utils/links'
import { plural } from '@utils/text'
import { Send } from 'lucide-react'
import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router'

// A tick is for the agreements you saw. When they change, the job is unticked again.
const getTickName = ({ id, agreements }: Job) => [id, ...agreements].join('|')

const SendAll: React.FC = () => {
  const jobs = useCompleteJobs()
  const navigate = useNavigate()
  const refresh = useRefresh()
  // Nobody agrees to something for you. A job that gets ready while you look also starts unticked,
  // or it could be sent without you ever seeing it.
  const [ticks, setTicks] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(jobs.map((job) => [getTickName(job), job.agreements.length === 0])),
  )
  const isTicked = (job: Job) => ticks[getTickName(job)] ?? false
  const chosen = jobs.filter(isTicked)

  const send = async () => {
    if (chosen.length === 0) {
      showToast('Tick at least one job', false)
      return
    }

    const { sending, failed } = await api.sendAll(chosen.map(({ id }) => id))

    showToast(
      `Sending ${sending}. A window that needs you stays open.${failed.length > 0 ? ` Not sent: ${failed.join('; ')}` : ''}`,
    )
    await refresh()
    void navigate(PATHS.home)
  }

  return (
    <section className={cx(card, styles.page)}>
      <h2>Send all complete applications</h2>
      <p>
        Every required question is answered. Untick any you do not want. Jobs that include an
        agreement start unticked: tick them if you accept it.
      </p>
      {jobs.length === 0 ? (
        <p className={dim}>No complete applications on this day.</p>
      ) : (
        <>
          <ul className={styles.list}>
            {jobs.map((job) => (
              <li key={job.id} className={styles.item}>
                <label className={pick}>
                  <input
                    className={toggle}
                    type="checkbox"
                    checked={isTicked(job)}
                    onChange={({ target }) =>
                      setTicks((current) => ({ ...current, [getTickName(job)]: target.checked }))
                    }
                  />
                  <span>
                    {job.company}: {job.title}
                    <small>
                      {job.score} of 100, sends to {getHost(job.formUrl)}
                    </small>
                    {job.agreements.map((agreement) => (
                      <small key={agreement} className={warning}>
                        You would be agreeing to: {agreement}
                      </small>
                    ))}
                  </span>
                </label>
                <Link className={button} to={getJobPath(job.id)}>
                  Open
                </Link>
              </li>
            ))}
          </ul>
          <div className={row}>
            <HoldButton tone="go" onConfirm={send}>
              <Send />
              Hold to send {plural(chosen.length, 'application')}
            </HoldButton>
          </div>
        </>
      )}
    </section>
  )
}

const SendAllScreen: React.FC = () => {
  const { overview } = useOverview()

  return overview ? <SendAll /> : null
}

export default SendAllScreen
