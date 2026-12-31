import type { Settings, SettingsChange } from '@app-types/api'
import { api, settingsQuery } from '@services/api'
import { showToast } from '@stores/toastStore'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

const toNumber = (text: string) => (text === '' ? null : Number(text))

/** The settings as you see them. Each change is saved by itself, one after the other. */
export const useSettingsForm = (saved: Settings) => {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState({
    profiles: saved.profiles,
    usRemote: saved.usRemote,
    sheetUrl: saved.sheetUrl,
    send: saved.send,
    simple: saved.simple,
    advanced: saved.advanced,
    steps: saved.steps,
    limit: String(saved.limit),
    minScore: String(saved.minScore),
  })
  // A refused value is still on the page, so saving something else does not make this go away.
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [waiting, setWaiting] = useState(0)
  const [hasSaved, setHasSaved] = useState(false)
  const { mutateAsync } = useMutation({ mutationFn: api.saveSettings, scope: { id: 'settings' } })

  const send = async (change: SettingsChange, name: string) => {
    setWaiting((count) => count + 1)

    try {
      const next = await mutateAsync(change)

      queryClient.setQueryData(settingsQuery.queryKey, next)
      setHasSaved(true)
      setProblems((current) =>
        name === 'all'
          ? {}
          : Object.fromEntries(
              Object.entries(current).filter(([key]) => key !== name && key !== 'all'),
            ),
      )
      return next
    } catch (error) {
      const { message } = error as Error

      setProblems((current) => ({ ...current, [name]: message }))
      showToast(message)
      return null
    } finally {
      setWaiting((count) => count - 1)
    }
  }

  const change = (part: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...part }))
  const [problem] = Object.values(problems)

  return {
    draft,
    status: problem
      ? `Not saved: ${problem}`
      : waiting > 0
        ? 'Saving...'
        : hasSaved
          ? 'Saved'
          : 'Changes save by themselves',
    hasProblem: Boolean(problem),
    /** Changes what you see without saving it, while you type. */
    change,
    save: (part: Partial<Omit<typeof draft, 'limit' | 'minScore'>>) => {
      const [name] = Object.keys(part)

      change(part)
      return send(part, name)
    },
    saveNumber: (name: 'limit' | 'minScore', text: string) => {
      change({ [name]: text })
      return send({ [name]: toNumber(text) }, name)
    },
    saveStep: (task: string, step: Settings['steps'][string]) => {
      setDraft((current) => ({ ...current, steps: { ...current.steps, [task]: step } }))
      return send({ steps: { [task]: step } }, `steps ${task}`)
    },
    /** Sends the whole page once more, so a value that was refused is noticed. */
    saveAll: async () => {
      const next = await send(
        { ...draft, limit: toNumber(draft.limit), minScore: toNumber(draft.minScore) },
        'all',
      )

      if (next) {
        showToast('✓ Settings saved. The next run uses them.', false)
      }
    },
  }
}

export type SettingsForm = ReturnType<typeof useSettingsForm>
