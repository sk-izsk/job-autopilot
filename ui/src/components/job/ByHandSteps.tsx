import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import { useDraft } from '@hooks/useDraft'
import { useJobAction } from '@hooks/useJobAction'
import { box, field, row } from '@styles/layout.css'
import { isByEmail } from '@utils/jobs'
import { getTextDraft } from '@utils/drafts'
import { Check, FolderOpen } from 'lucide-react'
import React from 'react'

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
          there, read the email on this page and send it. Then press{' '}
          <Button onPress={() => act('applied')}>
            <Check />
            I already applied
          </Button>
        </p>
      </section>
    )
  }

  return (
    <section className={box} aria-label="Apply yourself">
      <strong>You apply to this one yourself</strong>
      <p>
        I could not find a form I can fill here. Your documents are written, so it takes three
        steps:
      </p>
      <ol>
        <li>
          <ExternalLink href={job.formUrl || job.url}>Open the application page</ExternalLink>
        </li>
        <li>
          Attach your files.{' '}
          <Button onPress={() => act('show')}>
            <FolderOpen />
            Show files in Finder
          </Button>
        </li>
        <li>
          When it is sent, come back and press{' '}
          <Button onPress={() => act('applied')}>
            <Check />
            I already applied
          </Button>
        </li>
      </ol>
      <p>
        Does that page lead to a form, for example "Apply without an account"? Paste its address and
        I will fill it in:
      </p>
      <div className={row}>
        <input
          className={field}
          type="url"
          placeholder="https://..."
          aria-label="Link to the application page"
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
        <Button onPress={() => act('link', { url: link })}>Fill this form for me</Button>
      </div>
    </section>
  )
}
