import * as styles from '@components/common/handoff.css'
import { hiddenText } from '@styles/layout.css'
import { cx } from '@utils/cn'
import type { PropsWithChildren } from 'react'
import React, { useState } from 'react'

const BARS = ['60%', '40%', '90%', '75%', '82%']

interface HandoffProps extends PropsWithChildren {
  isReady: boolean
  // For screen readers, which do not see the grey bars.
  text: string
}

/** Grey bars while something loads for the first time, wiped away by the real thing. */
export const Handoff: React.FC<HandoffProps> = ({ isReady, text, children }) => {
  const [hasBars, setHasBars] = useState(!isReady)

  return (
    <div className={cx(styles.handoff, !isReady && styles.waiting)}>
      {isReady ? children : <p className={hiddenText}>{text}</p>}
      {hasBars ? (
        <div
          className={cx(styles.skeleton, isReady && styles.leaving)}
          aria-hidden="true"
          onAnimationEnd={() => setHasBars(false)}
        >
          {BARS.map((width) => (
            <i key={width} style={{ width }} />
          ))}
        </div>
      ) : null}
    </div>
  )
}
