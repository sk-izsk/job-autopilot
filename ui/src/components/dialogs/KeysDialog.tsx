import { Modal } from '@components/common/Modal'
import * as styles from '@components/dialogs/dialogs.css'
import { dim } from '@styles/layout.css'
import React, { Fragment } from 'react'

const KEYS = [
  ['L', 'Add job links'],
  ['/', 'Search your jobs'],
  ['H', 'Home, with all jobs'],
  ['T', 'Light or dark'],
  ['M', 'Sounds on or off'],
  ['?', 'This list'],
  ['Esc', 'Close a window, menu, calendar or the notifications'],
]

export const KeysDialog: React.FC = () => (
  <Modal name="keys" title="Keyboard shortcuts">
    <dl className={styles.keys}>
      {KEYS.map(([key, action]) => (
        <Fragment key={key}>
          <dt>
            <kbd className={styles.kbd}>{key}</kbd>
          </dt>
          <dd>{action}</dd>
        </Fragment>
      ))}
    </dl>
    <p className={dim}>
      They rest while you type. No key sends an application or saves it for later.
    </p>
  </Modal>
)
