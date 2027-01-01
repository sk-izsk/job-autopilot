import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import { HoldButton } from '@components/common/HoldButton'
import { ByHandSteps } from '@components/job/ByHandSteps'
import { DeleteButton } from '@components/job/DeleteButton'
import { DescriptionForm } from '@components/job/DescriptionForm'
import { Documents } from '@components/job/Documents'
import { FitSummary } from '@components/job/FitSummary'
import * as styles from '@components/job/job.css'
import { JobNav } from '@components/job/JobNav'
import { OutcomePicker } from '@components/job/OutcomePicker'
import { RecruiterEmail } from '@components/job/RecruiterEmail'
import { SkillQuestions } from '@components/job/SkillQuestions'
import { SubmitForm } from '@components/job/SubmitForm'
import { PATHS } from '@routes/paths'
import { useJobAction } from '@hooks/useJobAction'
import { box, card, dim, row } from '@styles/layout.css'
import { focusAttention } from '@utils/attention'
import { cx } from '@utils/cn'
import { getJobActions, getMessage, isByEmail } from '@utils/jobs'
import { Check, FolderOpen, RotateCcw, Ban, Bookmark, Undo2 } from 'lucide-react'
import React, { useEffect } from 'react'
import { useNavigate } from 'react-router'

export const JobPage: React.FC<{ job: Job }> = ({ job }) => {
  const act = useJobAction(job.id)
  const can = getJobActions(job)
  const navigate = useNavigate()
  const message = getMessage(job)
  // With little to do on the left, the documents and the email go there, so no half stays empty.
  const isShort = !can.questions && !can.description && !can.skillQuestions
  const papers = (
    <>
      {isByEmail(job) ? <RecruiterEmail job={job} /> : null}
      {can.documents ? <Documents job={job} /> : null}
    </>
  )
  const experience = can.addExperience ? <SkillQuestions job={job} isOptional /> : null
  const email = isByEmail(job) ? null : <RecruiterEmail job={job} />

  // Only when it opens, so nothing moves while you work on it.
  useEffect(focusAttention, [])

  return (
    <>
      <JobNav jobId={job.id} />
      <article className={cx(card, styles.sheet)}>
        <header className={styles.head}>
          <div>
            <h2>{job.title}</h2>
            <p className={dim}>
              {[
                job.company,
                job.location,
                job.posted && `posted ${job.posted}`,
                job.source && `from ${job.source}`,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <ExternalLink href={job.url}>Open the job page</ExternalLink>
          </div>
          {job.score ? (
            <div className={styles.score}>
              {job.score}
              <small>of 100</small>
            </div>
          ) : null}
        </header>
        {message || can.wait ? (
          <div className={box}>
            {message}
            {can.wait ? <progress aria-label={message || 'Working'} /> : null}
          </div>
        ) : null}
        {job.trap ? (
          <section className={box}>
            <h3>Hidden instruction for AI in this posting</h3>
            <pre>{job.trap}</pre>
            <p>
              It was ignored. This employer screens for AI-written applications, so read every
              answer yourself before you approve it.
            </p>
          </section>
        ) : null}
        <div className={styles.columns}>
          <div>
            {can.applyByHand ? <ByHandSteps job={job} /> : null}
            {can.outcome ? <OutcomePicker job={job} /> : null}
            {can.description ? <DescriptionForm jobId={job.id} /> : null}
            {can.skillQuestions ? <SkillQuestions job={job} /> : null}
            {can.continueAnyway ? (
              <div className={row}>
                <Button tone="go" onPress={() => act('answer', { trapOk: true })}>
                  Continue anyway
                </Button>
              </div>
            ) : null}
            <SubmitForm job={job} />
            {isShort ? papers : null}
            {isShort ? experience : null}
            {isShort ? email : null}
          </div>
          <div>
            {isShort ? null : papers}
            {job.gap_block ? <FitSummary job={job} /> : null}
            {isShort ? null : experience}
            {isShort ? null : email}
            {job.note || job.handoff ? (
              <details>
                <summary>Company note and interview handoff</summary>
                <pre>{[job.note, job.handoff].filter(Boolean).join('\n\n')}</pre>
              </details>
            ) : null}
          </div>
        </div>
        <footer className={cx(row, styles.footer)}>
          {can.documents && !can.applyByHand ? (
            <Button onPress={() => act('show')}>
              <FolderOpen />
              Show files in Finder
            </Button>
          ) : null}
          {can.applied ? (
            <Button onPress={() => act('applied')}>
              <Check />
              I already applied
            </Button>
          ) : null}
          {can.restore ? (
            <Button tone="go" onPress={() => act('restore')}>
              <Undo2 />
              Move back
            </Button>
          ) : null}
          {can.retry ? (
            <Button onPress={() => act('retry')}>
              <RotateCcw />
              Write it again
            </Button>
          ) : null}
          {can.later ? (
            <HoldButton
              onConfirm={async () => {
                await act('later')
                void navigate(PATHS.home)
              }}
            >
              <Bookmark />
              Hold to save for later
            </HoldButton>
          ) : null}
          {can.skip ? (
            <HoldButton
              onConfirm={async () => {
                await act('skip')
                void navigate(PATHS.home)
              }}
            >
              <Ban />
              Hold to skip
            </HoldButton>
          ) : null}
          {can.delete ? (
            <DeleteButton job={job} onDeleted={() => void navigate(PATHS.home)} />
          ) : null}
        </footer>
      </article>
    </>
  )
}
