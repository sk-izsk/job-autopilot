import { Board } from '@components/board/Board'
import { Handoff } from '@components/common/Handoff'
import { Hero } from '@components/home/Hero'
import { HomeStart } from '@components/home/HomeStart'
import { useOverview } from '@hooks/useOverview'
import { settingsQuery } from '@services/api'
import { dim } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React from 'react'

// It only exists while nothing runs, so its numbers are read again after each run.
const Start: React.FC = () => {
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
  const { overview, error } = useOverview()

  // The line at the top says that the program is gone, so nothing here pretends to load.
  if (!overview && error) {
    return null
  }

  return (
    <Handoff isReady={Boolean(overview)} text="Loading your jobs...">
      <Hero>
        <Start />
      </Hero>
      <Board />
    </Handoff>
  )
}

export default HomeScreen
