import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { Copyable } from '@components/common/Copyable'
import { ExternalLink } from '@components/common/ExternalLink'
import * as styles from '@components/job/job.css'
import { useDraft } from '@hooks/useDraft'
import { useJobAction } from '@hooks/useJobAction'
import { dim, field, row } from '@styles/layout.css'
import { getTextDraft } from '@utils/drafts'
import { getJobActions } from '@utils/jobs'
import { Mail, UserSearch } from 'lucide-react'
import React from 'react'

const STATUS_TEXTS: Record<string, string> = {
  sent: 'Email sent',
  sending: 'Sending the email...',
  unknown: 'No answer from n8n. Check your Sent folder before sending again.',
}

const EmailForm: React.FC<{ job: Job }> = ({ job }) => {
  const { id, contact, emailStatus } = job
  const act = useJobAction(id)
  const [subject, setSubject] = useDraft(getTextDraft(id, 'subject'), job.email_subject ?? '')
  const [body, setBody] = useDraft(getTextDraft(id, 'body'), job.email_body ?? '')

  return (
    <section>
      <h3>Email to {job.email_to}</h3>
      {contact ? (
        <p>
          {contact.name}, {contact.title}.{' '}
          {contact.checked
            ? 'Address checked.'
            : 'This address could not be confirmed, so it may bounce.'}{' '}
          {contact.linkedin ? <ExternalLink href={contact.linkedin}>LinkedIn</ExternalLink> : null}
        </p>
      ) : null}
      <div className={styles.lineUp}>
        <input
          className={field}
          aria-label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        />
        <Copyable text={body} name="message">
          <textarea
            className={field}
            rows={10}
            aria-label="Message"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </Copyable>
      </div>
      <div className={row}>
        {getJobActions(job).sendEmail ? (
          <Button tone="go" onPress={() => act('email', { subject, body })}>
            <Mail />
            Send email with resume
          </Button>
        ) : (
          <span role="status">{STATUS_TEXTS[emailStatus ?? '']}</span>
        )}
      </div>
    </section>
  )
}

export const RecruiterEmail: React.FC<{ job: Job }> = ({ job }) => {
  const act = useJobAction(job.id)

  return (
    <>
      {job.email_to ? <EmailForm job={job} /> : null}
      {getJobActions(job).recruiter ? (
        <section>
          <h3>Email a recruiter</h3>
          {job.looking ? (
            <p role="status">
              Finding the right person and writing the email. This takes a minute or two.
            </p>
          ) : (
            <div className={row}>
              <Button onPress={() => act('recruiter')}>
                <UserSearch />

                {job.contact ? 'Look again' : 'Find a recruiter and write the email'}
              </Button>
              <span className={dim}>Nothing is sent until you press Send</span>
            </div>
          )}
        </section>
      ) : null}
    </>
  )
}
