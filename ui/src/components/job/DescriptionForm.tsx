import { Button } from '@components/common/Button'
import { useDraft } from '@hooks/useDraft'
import { useJobAction } from '@hooks/useJobAction'
import { field, row } from '@styles/layout.css'
import { getTextDraft } from '@utils/drafts'
import React from 'react'

export const DescriptionForm: React.FC<{ jobId: number }> = ({ jobId }) => {
  const act = useJobAction(jobId)
  const [text, setText] = useDraft(getTextDraft(jobId, 'jd'))

  return (
    <>
      <textarea
        className={field}
        rows={12}
        data-attention
        aria-label="Job description"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={row}>
        <Button tone="go" onPress={() => act('jd', { text })}>
          Write my application
        </Button>
      </div>
    </>
  )
}
