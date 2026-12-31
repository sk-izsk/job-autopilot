import type { Job } from '@app-types/api'
import { useJobAction } from '@hooks/useJobAction'
import { showToast } from '@stores/toastStore'
import { field, label } from '@styles/layout.css'
import { useMutation } from '@tanstack/react-query'
import React, { useId } from 'react'

const OUTCOMES = ['Interview', 'Offer', 'Rejected', 'Withdrawn']

export const OutcomePicker: React.FC<{ job: Job }> = ({ job }) => {
  const id = useId()
  const act = useJobAction(job.id)
  const { mutate, variables, isPending } = useMutation({
    mutationFn: (value: string) => act('outcome', { value }),
    onError: (error) => showToast(error.message),
  })

  return (
    <div>
      <label className={label} htmlFor={id}>
        What happened?
      </label>
      <select
        id={id}
        className={field}
        value={isPending ? variables : (job.outcome ?? '')}
        onChange={(event) => mutate(event.target.value)}
      >
        <option value="">Applied, no answer yet</option>
        {OUTCOMES.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </div>
  )
}
