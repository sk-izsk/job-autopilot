import type { Job } from '@app-types/api'
import { HoldButton } from '@components/common/HoldButton'
import { useJobAction } from '@hooks/useJobAction'
import { scoredQuery } from '@services/api'
import { showToast } from '@stores/toastStore'
import { useQueryClient } from '@tanstack/react-query'
import { clearJobDrafts } from '@utils/drafts'
import { Trash2 } from 'lucide-react'
import React from 'react'

interface DeleteButtonProps {
  job: Pick<Job, 'id' | 'title'>
  // Only the icon, with this look.
  iconClassName?: string
  onDeleted?: () => void
}

/** Takes a job out of the list for good, with its documents. */
export const DeleteButton: React.FC<DeleteButtonProps> = ({
  job: { id, title },
  iconClassName,
  onDeleted,
}) => {
  const act = useJobAction(id)
  const queryClient = useQueryClient()

  return (
    <HoldButton
      className={iconClassName}
      label={iconClassName && `Hold to delete ${title}`}
      onConfirm={async () => {
        await act('delete')
        clearJobDrafts(id)
        showToast(`Deleted: ${title}`, false)
        onDeleted?.()
        await queryClient.invalidateQueries({ queryKey: scoredQuery.queryKey })
      }}
    >
      <Trash2 />
      {iconClassName ? null : 'Hold to delete'}
    </HoldButton>
  )
}
