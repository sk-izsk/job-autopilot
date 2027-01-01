import { Copyable } from '@components/common/Copyable'
import { Option } from '@components/settings/Option'
import { SettingsCard } from '@components/settings/SettingsCard'
import { extensionQuery } from '@services/api'
import { field } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React from 'react'

/** How to put the extension in your own browser, and the code that connects it. */
export const ExtensionCard: React.FC = () => {
  const { data } = useQuery(extensionQuery)
  const folder = data?.folder ?? ''
  const code = data?.code ?? ''

  return (
    <SettingsCard
      title="Autofill in your own browser"
      note="Optional. An extension for Vivaldi, Chrome and similar browsers that fills in the form you have open. You press Submit"
    >
      <Option
        title="Folder"
        note="On your browser's extensions page, turn on Developer mode, press Load unpacked and choose this folder. In the file window, Cmd+Shift+G lets you paste it"
      >
        <Copyable text={folder} name="the folder">
          <input className={field} readOnly value={folder} aria-label="Extension folder" />
        </Copyable>
      </Option>
      <Option title="Code" note="Click the extension and paste this once. Keep it to yourself">
        <Copyable text={code} name="the code">
          <input
            className={field}
            type="password"
            autoComplete="off"
            readOnly
            value={code}
            aria-label="Extension code"
          />
        </Copyable>
      </Option>
    </SettingsCard>
  )
}
