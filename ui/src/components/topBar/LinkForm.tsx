import type { LinkResult } from '@app-types/api'
import { button } from '@components/common/button.css'
import * as styles from '@components/topBar/topBar.css'
import { useDraft } from '@hooks/useDraft'
import { useRefresh } from '@hooks/useJobAction'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { field } from '@styles/layout.css'
import { useMutation } from '@tanstack/react-query'
import { cx } from '@utils/cn'
import { plural } from '@utils/text'
import { Plus } from 'lucide-react'
import React from 'react'

const describe = ({ added, known, bad }: LinkResult) =>
  [
    (added > 0 || known.length === 0) && `${plural(added, 'link')} saved for the next run.`,
    known.length === 1
      ? known[0].text
      : known.length > 1 &&
        `${known.length} links were already known, so nothing was done again. See Notifications.`,
    bad.length > 0 && `Still in the box, because these are not full links: ${bad.join(', ')}`,
  ]
    .filter(Boolean)
    .join(' ')

export const LinkForm: React.FC = () => {
  const refresh = useRefresh()
  const [urls, setUrls] = useDraft('links')
  const { mutate, isPending } = useMutation({
    mutationFn: api.addLinks,
    onSuccess: (result) => {
      setUrls(result.bad.join('\n'))
      showToast(describe(result), false)
      void refresh()
    },
    onError: (error) => showToast(error.message),
  })

  const submit = (event: React.SyntheticEvent) => {
    event.preventDefault()

    if (urls.trim() && !isPending) {
      mutate(urls)
    }
  }

  return (
    <form className={styles.linkForm} onSubmit={submit}>
      <textarea
        className={cx(field, styles.linkField)}
        rows={1}
        required
        readOnly={isPending}
        placeholder="Paste job links"
        aria-label="Job links, separated by commas or new lines"
        value={urls}
        onChange={(event) => setUrls(event.target.value)}
        onKeyDown={(event) => {
          // Enter while composing an accent or a character only finishes that character.
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            submit(event)
          }
        }}
      />
      <button className={button} disabled={isPending}>
        <Plus />
        Add
      </button>
    </form>
  )
}
