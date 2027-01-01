import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import * as styles from '@components/job/job.css'
import { useDraft } from '@hooks/useDraft'
import { useJobAction } from '@hooks/useJobAction'
import { PATHS } from '@routes/paths'
import { box, field, row } from '@styles/layout.css'
import { isByEmail } from '@utils/jobs'
import { getTextDraft } from '@utils/drafts'
import { Check, FolderOpen } from 'lucide-react'
import React from 'react'
import { Link } from 'react-router'

export const ByHandSteps: React.FC<{ job: Job }> = ({ job }) => {
  const act = useJobAction(job.id)
  const [link, setLink] = useDraft(getTextDraft(job.id, 'link'))

  if (isByEmail(job)) {
    return (
      <section className={box} aria-label="Apply by email">
        <strong>This one has no form, but gives an address: {job.email_to}</strong>
        <p>
          The email is written, with your resume attached. Check that the{' '}
          <ExternalLink href={job.formUrl || job.url}>job page</ExternalLink> asks you to apply
          there, read the email below and send it. Then press I already applied.
        </p>
        <div className={row}>
          <Button onPress={() => act('applied')}>
            <Check />
            I already applied
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className={box} aria-label="Apply yourself">
      <strong>You apply to this one yourself</strong>
      <p>
        {job.refused
          ? 'This site blocks programs, so I cannot see its form. It should open normally in your own browser.'
          : 'I could not find a form I can fill here.'}{' '}
        Your documents are written, so it takes three steps:
      </p>
      <ol className={styles.steps}>
        <li>
          <span>
            <ExternalLink href={job.formUrl || job.url}>Open the application page</ExternalLink>.
            The browser extension from <Link to={PATHS.settings}>Settings</Link> can fill in the
            form there.
          </span>
        </li>
        <li>
          <span>Attach your files.</span>
          <Button onPress={() => act('show')}>
            <FolderOpen />
            Show files in Finder
          </Button>
        </li>
        <li>
          <span>When it is sent, come back and press</span>
          <Button onPress={() => act('applied')}>
            <Check />
            I already applied
          </Button>
        </li>
      </ol>
      {job.refused ? null : (
        <div className={styles.paste}>
          <p>
            Does that page lead to a form, for example "Apply without an account"? Paste its address
            and I will fill it in:
          </p>
          <div className={styles.lineUp}>
            <textarea
              className={field}
              rows={3}
              spellCheck={false}
              placeholder="https://..."
              aria-label="Link to the application page"
              value={link}
              onChange={(event) => setLink(event.target.value)}
            />
          </div>
          <div className={row}>
            <Button onPress={() => act('link', { url: link })}>Fill this form for me</Button>
          </div>
        </div>
      )}
    </section>
  )
}
