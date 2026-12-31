import { SettingsForm } from '@components/settings/SettingsForm'
import { modelsQuery, settingsQuery } from '@services/api'
import { dim } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React from 'react'

const SettingsScreen: React.FC = () => {
  const settings = useQuery(settingsQuery)
  const models = useQuery(modelsQuery)
  const error = settings.error ?? models.error

  // The form starts from these values, so it waits for the newest instead of the ones kept earlier.
  if (settings.data && models.data && settings.isFetchedAfterMount) {
    return <SettingsForm settings={settings.data} engines={models.data.engines} />
  }

  return (
    <p className={dim}>
      {error ? `The settings could not be read: ${error.message}` : 'Loading your settings...'}
    </p>
  )
}

export default SettingsScreen
