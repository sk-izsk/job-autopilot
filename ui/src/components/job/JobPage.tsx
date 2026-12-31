import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import { ByHandSteps } from '@components/job/ByHandSteps'
import { DescriptionForm } from '@components/job/DescriptionForm'
import { Documents } from '@components/job/Documents'
import { OutcomePicker } from '@components/job/OutcomePicker'
import { RecruiterEmail } from '@components/job/RecruiterEmail'
import { SkillQuestions } from '@components/job/SkillQuestions'
import { SubmitForm } from '@components/job/SubmitForm'
import { useJobAction } from '@hooks/useJobAction'
import { box, dim, row } from '@styles/layout.css'
import { getJobActions, getMessage } from '@utils/jobs'
import { joinParts } from '@utils/text'
import React from 'react'

export const JobPage: React.FC<{ job: Job }> = ({ job }) => {
  const act = useJobAction(job.id)
  const can = getJobActions(job)
  const message = getMessage(job)

  return (
    <article>
      <h2>{job.title}</h2>
      <p className={dim}>
        {joinParts(
          job.company,
          job.location,
          job.posted && `posted ${job.posted}`,
          job.source && `from ${job.source}`,
          job.score ? `${job.score}/100` : null,
        )}
      </p>
      <ExternalLink href={job.url}>Open the job page</ExternalLink>
      {message ? <div className={box}>{message}</div> : null}
      {can.applyByHand ? <ByHandSteps job={job} /> : null}
      {can.outcome ? <OutcomePicker job={job} /> : null}
      {can.description ? <DescriptionForm jobId={job.id} /> : null}
      {job.trap ? (
        <section className={box}>
          <h3>Hidden instruction for AI in this posting</h3>
          <pre>{job.trap}</pre>
          <p>
            It was ignored. This employer screens for AI-written applications, so read every answer
            yourself before you approve it.
          </p>
        </section>
      ) : null}
      {can.skillQuestions ? <SkillQuestions job={job} /> : null}
      {can.continueAnyway ? (
        <div className={row}>
          <Button tone="go" onPress={() => act('answer', { trapOk: true })}>
            Continue anyway
          </Button>
        </div>
      ) : null}
      {job.gap_block ? (
        <section>
          <h3>Fit</h3>
          <pre>{job.gap_block}</pre>
          {job.pivot ? <p>Angle: {job.pivot}</p> : null}
        </section>
      ) : null}
      {can.documents ? <Documents job={job} /> : null}
      <SubmitForm job={job} />
      {can.addExperience ? <SkillQuestions job={job} isOptional /> : null}
      <RecruiterEmail job={job} />
      {job.note || job.handoff ? (
        <details>
          <summary>Company note and interview handoff</summary>
          <pre>{[job.note, job.handoff].filter(Boolean).join('\n\n')}</pre>
        </details>
      ) : null}
      <div className={row}>
        {can.documents && !can.applyByHand ? (
          <Button onPress={() => act('show')}>Show files in Finder</Button>
        ) : null}
        {can.applied ? <Button onPress={() => act('applied')}>I already applied</Button> : null}
        {can.skip ? <Button onPress={() => act('skip')}>Skip this job</Button> : null}
        {can.retry ? <Button onPress={() => act('retry')}>Write it again</Button> : null}
      </div>
    </article>
  )
}
