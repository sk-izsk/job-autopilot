import type { LinkResult } from '@app-types/api'
import { button, tones } from '@components/common/button.css'
import { Modal } from '@components/common/Modal'
import * as styles from '@components/dialogs/dialogs.css'
import { useDraft } from '@hooks/useDraft'
import { useRefresh } from '@hooks/useJobAction'
import { api, scoredQuery, settingsQuery } from '@services/api'
import { closeModal } from '@stores/modalStore'
import { showToast } from '@stores/toastStore'
import { box, dim, field } from '@styles/layout.css'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cx } from '@utils/cn'
import { plural } from '@utils/text'
import React from 'react'

const describe = ({ added, known, bad }: LinkResult) =>
  [
    (added > 0 || known.length === 0) &&
      `${plural(added, 'link')} saved. Press Run only my links on the home page, or wait for the next run.`,
    known.length === 1
      ? known[0].text
      : known.length > 1 &&
        `${known.length} links were already known, so nothing was done again. See Notifications.`,
    bad.length > 0 && `Still in the box, because these are not full links: ${bad.join(', ')}`,
  ]
    .filter(Boolean)
    .join(' ')

const LinkForm: React.FC = () => {
  const refresh = useRefresh()
  const queryClient = useQueryClient()
  const [urls, setUrls] = useDraft('links')
  const { mutate, isPending, data, error } = useMutation({
    mutationFn: api.addLinks,
    onSuccess: (result) => {
      setUrls(result.bad.join('\n'))

      // With links left to correct, the window stays and says so itself.
      if (result.bad.length === 0) {
        closeModal()
        showToast(
          describe(result),
          false,
          result.known.length === 1 ? (result.known[0].id ?? undefined) : undefined,
        )
      }

      void refresh()
      // The home page counts the links on its button, and Scored jobs lists them.
      void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey })
      void queryClient.invalidateQueries({ queryKey: scoredQuery.queryKey })
    },
  })
  const problem = error?.message ?? (data && data.bad.length > 0 ? describe(data) : '')

  const submit = (event: React.SyntheticEvent) => {
    event.preventDefault()

    if (urls.trim() && !isPending) {
      mutate(urls)
    }
  }

  return (
    <form onSubmit={submit}>
      <p id="links-help">
        Paste one link or many. Separate them with a comma, a space or a new line. Then press Run
        only my links on the home page, or leave them for the next full run.
      </p>
      <textarea
        data-first
        className={field}
        rows={6}
        required
        readOnly={isPending}
        placeholder={'https://company.com/jobs/1, https://company.com/jobs/2'}
        aria-label="Job links"
        aria-describedby="links-help"
        value={urls}
        onChange={(event) => setUrls(event.target.value)}
        onKeyDown={(event) => {
          // Enter while composing an accent or a character only finishes that character.
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            submit(event)
          }
        }}
      />
      <div role="alert">{problem ? <p className={box}>{problem}</p> : null}</div>
      <div className={styles.foot}>
        <small className={dim}>
          <kbd className={styles.kbd}>Enter</kbd> adds them,{' '}
          <kbd className={styles.kbd}>Shift Enter</kbd> makes a new line
        </small>
        <button
          className={cx(button, tones.go)}
          disabled={isPending}
          aria-busy={isPending || undefined}
        >
          Add links
        </button>
      </div>
    </form>
  )
}

export const LinksDialog: React.FC = () => (
  <Modal name="links" title="Add job links">
    <LinkForm />
  </Modal>
)
