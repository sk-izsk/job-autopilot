import type { Run, Settings } from '@app-types/api'
import { Button } from '@components/common/Button'
import { button } from '@components/common/button.css'
import { useRefresh } from '@hooks/useJobAction'
import { PATHS } from '@routes/paths'
import { api } from '@services/api'
import { showToast } from '@stores/toastStore'
import { box, dim, row } from '@styles/layout.css'
import { countGoodEnough, countOlder } from '@utils/settings'
import { plural } from '@utils/text'
import { History, Link as LinkIcon, PenLine, Search } from 'lucide-react'
import React, { useState } from 'react'
import { Link } from 'react-router'

const KINDS: Record<string, string> = { engineering: 'developer', support: 'tech support' }
const SEND_TEXTS = {
  ask: 'You approve each one before it is sent.',
  auto: 'Complete ones are sent by themselves.',
  practice: 'Practice: nothing is sent.',
}

export const HomeStart: React.FC<{ settings: Settings }> = ({ settings }) => {
  const { profiles, limit, minScore, send, recent, last, links = 0 } = settings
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
    <>
      <p className={dim}>
        Looks for {kinds} jobs and writes up to {plural(limit, 'application')} for those scoring{' '}
        {minScore} or more. {SEND_TEXTS[send]}
      </p>
      <div className={row}>
        <Button tone="go" onPress={() => start('full')}>
          <Search />
          Find new jobs
        </Button>
        {links > 0 ? (
          <Button onPress={() => start('links')}>
            <LinkIcon />
            Run only my links ({links})
          </Button>
        ) : null}
        {good > 0 ? (
          <Button onPress={() => start('write')}>
            <PenLine />
            Write the next batch ({good} waiting)
          </Button>
        ) : null}
        {older > 0 ? (
          <Button onPress={() => start('older')}>
            <History />
            Score older jobs ({older})
          </Button>
        ) : null}
      </div>
      {problem ? (
        <div className={box} role="alert">
          <p>{problem}</p>
          <Link className={button} to={PATHS.settings}>
            Open settings
          </Link>
        </div>
      ) : null}
      {recent > 0 ? (
        <p className={dim}>
          {plural(recent, 'source was', 'sources were')} searched in the last few hours and will be
          skipped. <Button onPress={() => start('full', true)}>Search them again anyway</Button>
        </p>
      ) : null}
      {last ? <p className={dim}>Last run: {last}</p> : null}
    </>
  )
}
