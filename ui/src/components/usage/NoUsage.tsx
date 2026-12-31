import { DataTable } from '@components/usage/DataTable'
import { settingsQuery } from '@services/api'
import { box } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import { ENGINE_NAMES, STEP_SHARES } from '@utils/settings'
import React from 'react'

export const NoUsage: React.FC = () => {
  const { data } = useQuery(settingsQuery)

  return (
    <>
      <div className={box}>
        <strong>No AI calls counted in this time</strong>
        <p>
          Every call is counted from your next run on. Runs from before this page existed were not
          recorded.
        </p>
      </div>
      {data ? (
        <DataTable
          title="What each step will use"
          heads={['Step', 'AI', 'Usual share of a run']}
          rows={Object.entries(data.stepNames).map(([task, name]) => {
            const { engine, model } = data.advanced ? data.steps[task] : data.simple

            return [
              name,
              `${ENGINE_NAMES[engine]}${model ? `, ${model}` : ''}`,
              STEP_SHARES[task] ? `about ${STEP_SHARES[task].percent}%` : '',
            ]
          })}
        />
      ) : null}
    </>
  )
}
