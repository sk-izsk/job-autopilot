import * as styles from '@components/common/cup.css'
import { cx } from '@utils/cn'
import React from 'react'

interface CupProps {
  percent: number
  isMoving: boolean
}

/** Fills up as the work gets done. The numbers next to it say the same in words. */
export const Cup: React.FC<CupProps> = ({ percent, isMoving }) => (
  <div className={styles.cup} aria-hidden="true">
    <div
      className={cx(styles.coffee, isMoving && styles.moving)}
      style={{ translate: `0 ${100 - percent}%` }}
    />
  </div>
)
