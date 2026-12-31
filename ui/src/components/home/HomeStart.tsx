import type { Run, Settings } from '@app-types/api'
import { Button } from '@components/common/Button'
import { button } from '@components/common/button.css'
import * as styles from '@components/home/home.css'
import { useRefresh } from '@hooks/useJobAction'
import { PATHS } from '@routes/paths'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { box, dim, row } from '@styles/layout.css'
import { countGoodEnough, countOlder } from '@utils/settings'
import { plural } from '@utils/text'
import React, { useState } from 'react'
import { Link } from 'react-router'

const KINDS: Record<string, string> = { engineering: 'developer', support: 'tech support' }
const SEND_TEXTS = {
  ask: 'You approve each one before it is sent.',
  auto: 'Complete ones are sent by themselves.',
  practice: 'Practice: nothing is sent.',
}

export const HomeStart: React.FC<{ settings: Settings }> = ({ settings }) => {
  const { profiles, limit, minScore, send, recent, last } = settings
  const refresh = useRefresh()
  const [problem, setProblem] = useState('')
  const good = countGoodEnough(settings)
  const older = countOlder(settings)
  const kinds = profiles.map((name) => KINDS[name] ?? name).join(' and ')

  const start = async (run: Run, again = false) => {
    setProblem('')

    try {
      const { notes } = await api.start(run, again)

      if (notes.length > 0) {
        showToast(notes.join(' '))
      }
    } catch (error) {
      setProblem((error as Error).message)
      return
    }

    await refresh()
  }

  return (
    <section className={styles.home}>
      <h2>Find new jobs and apply</h2>
      <p>
        Looks for {kinds} jobs and writes up to {plural(limit, 'application')} for those scoring{' '}
        {minScore} or more. {SEND_TEXTS[send]}
      </p>
      <div className={row}>
        <Button tone="go" className={styles.start} onPress={() => start('full')}>
          Find new jobs
        </Button>
      </div>
      {problem ? (
        <div className={box} role="alert">
          <p>{problem}</p>
          <Link className={button} to={PATHS.settings}>
            Open settings
          </Link>
        </div>
      ) : null}
      {good > 0 || older > 0 ? (
        <>
          <p className={dim}>Or without a new search:</p>
          <div className={row}>
            {good > 0 ? (
              <Button onPress={() => start('write')}>Write the next batch ({good} waiting)</Button>
            ) : null}
            {older > 0 ? (
              <Button onPress={() => start('older')}>Score older jobs ({older})</Button>
            ) : null}
          </div>
        </>
      ) : null}
      {recent > 0 ? (
        <p className={dim}>
          {plural(recent, 'source was', 'sources were')} searched in the last few hours and will be
          skipped. <Button onPress={() => start('full', true)}>Search them again anyway</Button>
        </p>
      ) : null}
      {last ? <p className={dim}>Last run: {last}</p> : null}
    </section>
  )
}
