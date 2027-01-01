import type { Question } from '@app-types/api'
import { Button } from '@components/common/Button'
import { Copyable } from '@components/common/Copyable'
import * as styles from '@components/job/job.css'
import { useDraft } from '@hooks/useDraft'
import { check, field } from '@styles/layout.css'
import {
  getFieldState,
  getHint,
  getLabel,
  getPicked,
  toFieldValue,
  toSuggestion,
} from '@utils/answers'
import { getAnswerDraft } from '@utils/drafts'
import React, { useId } from 'react'

interface AnswerFieldProps {
  jobId: number
  question: Question
  // For a form you fill in yourself, in your own browser.
  canCopy?: boolean
}

export const AnswerField: React.FC<AnswerFieldProps> = ({ jobId, question, canCopy = false }) => {
  const id = useId()
  const hintId = useId()
  const helpId = useId()
  const [saved, setValue] = useDraft(getAnswerDraft(jobId, question), question.value)
  const { type, last, help } = question
  const options = question.options ?? []
  const value = toFieldValue(question, saved)
  const state = getFieldState(question, value)
  const label = (
    <>
      {getLabel(question)}
      {question.required ? <span className={styles.star}> *</span> : null}
    </>
  )
  const suggestion = toSuggestion(question)
  const hint = (
    <span id={hintId} className={styles.hints[state]}>
      {getHint(question)}
    </span>
  )
  // Where the page goes when it opens, see attention.ts.
  const attention = { 'data-attention': state === 'required' || undefined }
  const props = {
    id,
    className: field,
    value,
    required: question.required,
    'aria-describedby':
      [help && helpId, state !== 'answered' && hintId].filter(Boolean).join(' ') || undefined,
    onChange: (event: { target: { value: string } }) => setValue(event.target.value),
  }

  // A saved answer can be words, such as "Two weeks" for a date, so every other type is text.
  const written = type === 'textarea' ? <textarea {...props} /> : <input {...props} type="text" />

  if (type === 'checkbox') {
    return (
      <div className={styles.questions[state]} {...attention}>
        <label className={check}>
          <input
            type="checkbox"
            checked={value === 'yes'}
            onChange={(event) => setValue(event.target.checked ? 'yes' : '')}
          />
          <span>
            {label} {hint}
          </span>
        </label>
      </div>
    )
  }

  if (type === 'checkboxes') {
    const picked = getPicked(options, value)

    return (
      <fieldset className={styles.questions[state]} {...attention}>
        <legend>
          {label} {hint}
        </legend>
        {options.map((option) => (
          <label key={option} className={check}>
            <input
              type="checkbox"
              checked={picked.includes(option)}
              onChange={({ target }) =>
                setValue(
                  options
                    .filter((name) => (name === option ? target.checked : picked.includes(name)))
                    .join('\n'),
                )
              }
            />
            {option}
          </label>
        ))}
      </fieldset>
    )
  }

  return (
    <div className={styles.questions[state]} {...attention}>
      <label className={styles.label} htmlFor={id}>
        {label} {hint}
      </label>
      {help ? (
        <p id={helpId} className={styles.help}>
          {help}
        </p>
      ) : null}
      {options.length > 0 ? (
        <select {...props}>
          <option value="">Choose...</option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : canCopy ? (
        <Copyable text={value} name={question.label}>
          {written}
        </Copyable>
      ) : (
        written
      )}
      {/* Answers that can differ per job are only suggested. You decide. */}
      {last && !question.value ? (
        <div className={styles.last}>
          Last time ({last.from}): {last.answer}{' '}
          {suggestion ? (
            <Button tone="small" onPress={() => setValue(suggestion)}>
              Use this
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
