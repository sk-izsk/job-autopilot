import * as styles from '@components/settings/settings.css'
import type { PropsWithChildren, ReactNode } from 'react'
import React from 'react'

interface OptionProps extends PropsWithChildren {
  title: string
  note?: string
  extra?: ReactNode
}

/** One setting: what it is on the left, the choices on the right. */
export const Option: React.FC<OptionProps> = ({ title, note, extra, children }) => (
  <div className={styles.option}>
    <div>
      <strong>{title}</strong>
      {note ? <small className={styles.optionNote}>{note}</small> : null}
      {extra}
    </div>
    <div className={styles.picks} role="group" aria-label={title}>
      {children}
    </div>
  </div>
)
