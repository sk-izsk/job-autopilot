import type { Job } from '@app-types/api'
import { useJobAction } from '@hooks/useJobAction'
import { showToast } from '@stores/toastStore'
import { field, hiddenText, label } from '@styles/layout.css'
import { useMutation } from '@tanstack/react-query'
import { NO_ANSWER, OUTCOMES } from '@utils/applied'
import React, { useId } from 'react'

interface OutcomePickerProps {
  job: Job
  // Only read aloud, for where the column already says what this is.
  hiddenLabel?: string
}

export const OutcomePicker: React.FC<OutcomePickerProps> = ({ job, hiddenLabel }) => {
  const id = useId()
  const act = useJobAction(job.id)
  const { mutate, variables, isPending } = useMutation({
    mutationFn: (value: string) => act('outcome', { value }),
    onError: (error) => showToast(error.message),
  })

  return (
    <div>
      <label className={hiddenLabel ? hiddenText : label} htmlFor={id}>
        {hiddenLabel ?? 'What happened?'}
      </label>
      <select
        id={id}
        className={field}
        value={isPending ? variables : (job.outcome ?? '')}
        onChange={(event) => mutate(event.target.value)}
      >
        <option value="">{NO_ANSWER}</option>
        {OUTCOMES.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </div>
  )
}
