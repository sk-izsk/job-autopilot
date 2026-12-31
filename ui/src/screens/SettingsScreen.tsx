import { Handoff } from '@components/common/Handoff'
import { SettingsForm } from '@components/settings/SettingsForm'
import { modelsQuery, settingsQuery } from '@services/api'
import { dim } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React from 'react'

const SettingsScreen: React.FC = () => {
  const settings = useQuery(settingsQuery)
  const models = useQuery(modelsQuery)
  const error = settings.error ?? models.error

  if (error && !settings.data) {
    return <p className={dim}>The settings could not be read: {error.message}</p>
  }

  // The form starts from these values, so it waits for the newest instead of the ones kept earlier.
  const isReady = Boolean(settings.data && models.data && settings.isFetchedAfterMount)

  return (
    <Handoff isReady={isReady} text="Loading your settings...">
      {settings.data && models.data ? (
        <SettingsForm settings={settings.data} engines={models.data.engines} />
      ) : null}
    </Handoff>
  )
}

export default SettingsScreen
