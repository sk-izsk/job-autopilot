import { HomeStart } from '@components/home/HomeStart'
import * as styles from '@components/home/home.css'
import { useOverview } from '@hooks/useOverview'
import { settingsQuery } from '@services/api'
import { dim } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React from 'react'

// It only exists while nothing runs, so its numbers are read again after each run.
const Idle: React.FC = () => {
  const { data, isError } = useQuery(settingsQuery)

  if (data) {
    return <HomeStart settings={data} />
  }

  return (
    <p className={dim}>
      {isError ? 'The settings could not be read.' : 'Loading your settings...'}
    </p>
  )
}

const HomeScreen: React.FC = () => {
  const { overview } = useOverview()

  if (!overview) {
    return null
  }

  return overview.running ? (
    <section className={styles.home}>
      <h2>Working on it</h2>
      <p>
        Applications appear in the list as they are ready. You can review the first ones while the
        rest are written.
      </p>
    </section>
  ) : (
    <Idle />
  )
}

export default HomeScreen
