import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { useJobAction } from '@hooks/useJobAction'
import { useDraft } from '@hooks/useDraft'
import { readDraft, useDraftStore } from '@stores/draftStore'
import { showToast } from '@stores/toastStore'
import { check, dim, field, label, row } from '@styles/layout.css'
import { toNumberedText } from '@utils/answers'
import { getSkillDraft } from '@utils/drafts'
import React, { useId, useState } from 'react'

interface SkillFieldProps {
  jobId: number
  question: string
  found: string | null | undefined
  isWaiting: boolean
}

const SkillField: React.FC<SkillFieldProps> = ({ jobId, question, found, isWaiting }) => {
  const id = useId()
  const [text, setText] = useDraft(getSkillDraft(jobId, question))

  return (
    <>
      <label className={label} htmlFor={id}>
        {question}
      </label>
      {found ? <p className={dim}>Closest in your bank: {found}</p> : null}
      <textarea
        id={id}
        className={field}
        rows={3}
        data-attention={(isWaiting && !text.trim()) || undefined}
        placeholder="Where, how long and what you did. Leave empty to skip."
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </>
  )
}

/** Before the resume is written these hold the job up. Afterwards they are an offer. */
export const SkillQuestions: React.FC<{ job: Job; isOptional?: boolean }> = ({
  job,
  isOptional = false,
}) => {
  const { id, trap, gap_found: found } = job
  const questions = job.gap_questions ?? []
  const act = useJobAction(id)
  const [remember, setRemember] = useState(true)

  const send = async () => {
    const { drafts, clearDrafts } = useDraftStore.getState()
    const answers = questions.map((question) => readDraft(drafts, getSkillDraft(id, question), ''))

    if (isOptional && !answers.some((answer) => answer.trim())) {
      showToast('Type your experience first', false)
      return
    }

    await act('answer', {
      text: toNumberedText(answers),
      remember,
      ...(isOptional ? {} : { trapOk: Boolean(trap) }),
    })
    clearDrafts(getSkillDraft(id))
  }

  return (
    <section>
      <h3>{isOptional ? 'Optional: have you done this?' : 'Have you done this?'}</h3>
      {isOptional ? (
        <p className={dim}>
          I looked in your resume and your zsk-jd bank and did not find these, so the resume does
          not claim them. Add your experience only if you have it.
        </p>
      ) : null}
      {questions.map((question, index) => (
        <SkillField
          key={question}
          jobId={id}
          question={question}
          found={found?.[index]}
          isWaiting={!isOptional}
        />
      ))}
      <label className={check}>
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
        />
        Remember my answers for other jobs
      </label>
      <div className={row}>
        <Button tone={isOptional ? 'plain' : 'go'} onPress={send}>
          {isOptional ? 'Add it and write again' : 'Continue'}
        </Button>
      </div>
    </section>
  )
}
