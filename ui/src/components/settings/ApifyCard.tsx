import type { ApifyToken } from '@app-types/api'
import { Option } from '@components/settings/Option'
import { Pick } from '@components/settings/Pick'
import { SettingsCard } from '@components/settings/SettingsCard'
import { api, apifyQuery } from '@services/api'
import { showToast } from '@stores/toastStore'
import { dim } from '@styles/layout.css'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatShortDate } from '@utils/dates'
import React from 'react'

const describe = ({ problem, left, total, resets }: ApifyToken) =>
  problem || `$${left.toFixed(2)} of $${total} left, resets ${formatShortDate(resets)}`

/** Asking for the credit is slow, so this card loads by itself. */
export const ApifyCard: React.FC = () => {
  const queryClient = useQueryClient()
  const { data, isError } = useQuery(apifyQuery)
  const { mutate, isPending } = useMutation({
    mutationFn: (change: () => Promise<unknown>) => change(),
    onError: (error) => showToast(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: apifyQuery.queryKey }),
  })

  return (
    <SettingsCard
      title="Apify search"
      note="Used for LinkedIn, Google and Hiring Cafe. Without it, the free sources still run"
    >
      {data ? (
        <fieldset disabled={isPending}>
          <Option title="Search with Apify">
            <Pick
              title="Use Apify"
              isPicked={data.on}
              onPick={(isPicked) => mutate(() => api.useApify(isPicked))}
            />
          </Option>
          {data.on ? (
            <Option title="Token in use" note="Added in the .env file">
              {data.tokens.map((item) => (
                <Pick
                  key={item.token}
                  name="token"
                  title={`Token ${item.token}`}
                  note={describe(item)}
                  isPicked={item.inUse}
                  onPick={() => mutate(() => api.useApifyToken(item.token))}
                />
              ))}
              {data.tokens.length === 0 ? <p className={dim}>No token yet.</p> : null}
            </Option>
          ) : null}
        </fieldset>
      ) : (
        <p className={dim}>
          {isError ? 'Could not check your credit.' : 'Checking your credit...'}
        </p>
      )}
    </SettingsCard>
  )
}
