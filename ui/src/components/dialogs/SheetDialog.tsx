import { Button } from '@components/common/Button'
import { Modal } from '@components/common/Modal'
import * as styles from '@components/dialogs/dialogs.css'
import { PATHS } from '@routes/paths'
import { api, settingsQuery } from '@services/api'
import { closeModal } from '@stores/modalStore'
import { box, dim } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React, { useState } from 'react'
import { Link } from 'react-router'

/** Says what to do before the sheet covers this page. */
const SheetSteps: React.FC = () => {
  const { data: settings } = useQuery(settingsQuery)
  const [result, setResult] = useState('')
  const hasOwnSheet = Boolean(settings?.sheetUrl)

  const open = async () => {
    try {
      await api.openSheet()
      setResult('Your list is copied. In the sheet, click cell A1 and press ⌘V.')
    } catch (error) {
      setResult((error as Error).message)
    }
  }

  return (
    <>
      <p>
        Puts every job you applied to in a Google Sheet, with its status, the date and when to
        follow up. This page cannot write into Google itself, so you paste once:
      </p>
      <ol className={styles.steps}>
        <li>
          Press the button. Your list is copied, and {hasOwnSheet ? 'your' : 'a new, empty'} sheet
          opens.
        </li>
        <li>In the sheet, click the first cell, A1.</li>
        <li>
          Press <kbd className={styles.kbd}>⌘ V</kbd>. Your applications appear.
        </li>
      </ol>
      <Button data-first tone="go" onPress={open}>
        Copy my list and open the sheet
      </Button>
      <div role="alert">{result ? <p className={box}>{result}</p> : null}</div>
      <p className={dim}>
        {hasOwnSheet
          ? 'Pasting replaces columns A to J, and new applications come on top. Keep your own notes in another tab of the sheet. '
          : 'Want the same sheet every time, instead of a new one? Save its address in Settings, under Google Sheet. '}
        <Link to={PATHS.settings} onClick={closeModal}>
          Open Settings
        </Link>
      </p>
    </>
  )
}

export const SheetDialog: React.FC = () => (
  <Modal name="sheet" title="Your applications in Google Sheets">
    <SheetSteps />
  </Modal>
)
