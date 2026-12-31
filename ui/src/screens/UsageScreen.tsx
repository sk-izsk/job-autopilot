import { Button } from '@components/common/Button'
import { NoUsage } from '@components/usage/NoUsage'
import { UsageReport } from '@components/usage/UsageReport'
import { usageQuery } from '@services/api'
import { dim, row } from '@styles/layout.css'
import { useQuery } from '@tanstack/react-query'
import React, { useState } from 'react'

const SPANS = [
  { days: 1, title: 'Today' },
  { days: 7, title: '7 days' },
  { days: 30, title: '30 days' },
]

const UsageScreen: React.FC = () => {
  const [days, setDays] = useState(1)
  const { data, error } = useQuery(usageQuery(days))

  return (
    <section>
      <h2>Token use</h2>
      <div className={row}>
        {SPANS.map((span) => (
          <Button
            key={span.days}
            aria-pressed={span.days === days}
            onPress={() => setDays(span.days)}
          >
            {span.title}
          </Button>
        ))}
      </div>
      {data ? (
        data.steps.length > 0 ? (
          <UsageReport usage={data} hasDays={days > 1} />
        ) : (
          <NoUsage />
        )
      ) : (
        <p className={dim}>{error ? error.message : 'Loading...'}</p>
      )}
    </section>
  )
}

export default UsageScreen
