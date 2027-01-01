import type { WaitingLink } from '@app-types/api'
import { Button } from '@components/common/Button'
import { ExternalLink } from '@components/common/ExternalLink'
import * as styles from '@components/scored/scored.css'
import { useRefresh } from '@hooks/useJobAction'
import { useOverview } from '@hooks/useOverview'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { box, row } from '@styles/layout.css'
import { plural } from '@utils/text'
import { Link2 } from 'lucide-react'
import React from 'react'

/** Links you pasted that no run has scored yet, so they are not lost between pasting and scoring. */
export const WaitingLinks: React.FC<{ links: WaitingLink[] }> = ({ links }) => {
  const isRunning = useOverview().overview?.running
  const refresh = useRefresh()

  const start = async () => {
    const { notes } = await api.start('links')

    if (notes.length > 0) {
      showToast(notes.join(' '))
    }

    await refresh()
  }

  return (
    <section className={box} aria-label="Your links without a score">
      <strong>{plural(links.length, 'link')} you added, without a score yet</strong>
      <ul className={styles.waiting}>
        {links.map(({ url, title, company }) => (
          <li key={url}>
            <ExternalLink href={url}>
              {[title, company].filter(Boolean).join(' at ') || url}
            </ExternalLink>
          </li>
        ))}
      </ul>
      {isRunning ? (
        <p>A run is going on. Links it does not take are scored in the next one.</p>
      ) : (
        <div className={row}>
          <Button onPress={start}>
            <Link2 />
            Run only my links
          </Button>
          <span>Scores them, and writes the ones that score high enough.</span>
        </div>
      )}
    </section>
  )
}
