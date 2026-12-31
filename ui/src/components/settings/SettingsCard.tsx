import * as styles from '@components/settings/settings.css'
import { card } from '@styles/layout.css'
import type { PropsWithChildren } from 'react'
import React from 'react'

interface SettingsCardProps extends PropsWithChildren {
  title: string
  note: string
}

export const SettingsCard: React.FC<SettingsCardProps> = ({ title, note, children }) => (
  <section className={card} aria-label={title}>
    <h3>{title}</h3>
    <p className={styles.cardNote}>{note}</p>
    {children}
  </section>
)
