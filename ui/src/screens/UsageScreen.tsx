import { PillGroup } from '@components/common/PillGroup'
import { NoUsage } from '@components/usage/NoUsage'
import { UsageReport } from '@components/usage/UsageReport'
import { usageQuery } from '@services/api'
import { card, dim, row } from '@styles/layout.css'
import { page } from '@components/usage/usage.css'
import { cx } from '@utils/cn'
import { useQuery } from '@tanstack/react-query'
import React, { useState } from 'react'

const SPANS = [
  { value: 1, title: 'Today' },
  { value: 7, title: '7 days' },
  { value: 30, title: '30 days' },
]

const UsageScreen: React.FC = () => {
  const [days, setDays] = useState(1)
  const { data, error } = useQuery(usageQuery(days))

  return (
    <section className={cx(card, page)}>
      <h2>Token use</h2>
      <div className={row}>
        <PillGroup label="Time" options={SPANS} chosen={days} onChoose={setDays} />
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
