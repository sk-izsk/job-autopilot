import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import { AnswerField } from '@components/job/AnswerField'
import * as styles from '@components/job/job.css'
import { useJobAction } from '@hooks/useJobAction'
import { dim, row } from '@styles/layout.css'
import { focusAttention } from '@utils/attention'
import { readAnswers } from '@utils/drafts'
import { getJobActions } from '@utils/jobs'
import { getHost } from '@utils/links'
import { AppWindow, Send } from 'lucide-react'
import React from 'react'

const getNextStep = ({ youSubmit, captcha, formUrl }: Job) =>
  youSubmit
    ? 'This site checks that a person is sending. I fill the form in, you check it and press Submit in that window. You can open several side by side.'
    : captcha
      ? 'This site needs you at the end (a CAPTCHA or more pages). A window opens and fills itself in: finish it there and wait for the thank-you page. You can open several side by side.'
      : `Sends to ${getHost(formUrl)}`

/** The answers, and the only button on this page that sends an application. */
export const SubmitForm: React.FC<{ job: Job }> = ({ job }) => {
  const act = useJobAction(job.id)
  const can = getJobActions(job)

  // The program says what is missing, and the page goes there.
  const approve = async () => {
    try {
      await act('approve', { answers: readAnswers(job) })
    } catch (error) {
      focusAttention()
      throw error
    }
  }

  return (
    <>
      {can.questions ? (
        <section>
          <h3>Answers for the form</h3>
          {job.questions.map((question) => (
            <AnswerField
              key={question.key}
              jobId={job.id}
              question={question}
              canCopy={can.ownBrowser}
            />
          ))}
        </section>
      ) : null}
      {can.approve ? (
        <div className={styles.action}>
          <Button tone="go" onPress={approve}>
            {job.youSubmit ? <AppWindow /> : <Send />}
            {job.youSubmit ? 'Open it filled in' : 'Approve and submit'}
          </Button>
          <span className={dim}>{getNextStep(job)}</span>
        </div>
      ) : null}
      {can.ownBrowser ? (
        <p className={dim}>
          Refused in that window?{' '}
          <ExternalLink href={job.formUrl}>Open the form in your own browser</ExternalLink>, copy
          the answers above, attach your files (Show files in Finder), then come back and press "I
          already applied".
        </p>
      ) : null}
      {can.openForm ? (
        <div className={row}>
          {can.reopen ? (
            <Button tone="go" onPress={() => act('reopen', { answers: readAnswers(job) })}>
              <AppWindow />
              Open it filled in
            </Button>
          ) : null}
          <ExternalLink href={job.formUrl || job.url}>Open the application page</ExternalLink>
        </div>
      ) : null}
    </>
  )
}
