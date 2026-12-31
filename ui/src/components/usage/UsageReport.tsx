import type { Usage, UsageNumbers } from '@app-types/api'
import { DataTable } from '@components/usage/DataTable'
import { dim } from '@styles/layout.css'
import { formatDay } from '@utils/dates'
import { ENGINE_NAMES } from '@utils/settings'
import { plural } from '@utils/text'
import { formatCost, formatTokens, formatTotal, sumTokens } from '@utils/usage'
import React from 'react'

const HEADS = ['Calls', 'Read', 'Re-read', 'Written', 'API price']

const sum = (rows: Usage['steps'], read: (row: UsageNumbers) => number) =>
  rows.reduce((total, row) => total + read(row), 0)

interface UsageReportProps {
  usage: Usage
  hasDays: boolean
}

export const UsageReport: React.FC<UsageReportProps> = ({ usage: { steps, days }, hasDays }) => {
  const total = sum(steps, sumTokens)
  const paid = sum(steps, ({ cost }) => cost ?? 0)
  const calls = sum(steps, (row) => row.calls)
  const lost = calls - sum(steps, ({ known }) => known)
  const getCells = (row: UsageNumbers) => [
    row.calls,
    formatTokens(row.input),
    formatTokens(row.cached),
    formatTokens(row.output),
    formatCost(row.cost, paid),
  ]

  return (
    <>
      <p>
        {formatTokens(total)} tokens in {calls} AI calls.
      </p>
      <DataTable
        title="By step"
        heads={['Step', 'Model', 'Tokens', ...HEADS]}
        rows={steps.map((row) => [
          row.step,
          row.model === 'default' ? ENGINE_NAMES[row.engine] : row.model,
          formatTotal(row, total),
          ...getCells(row),
        ])}
      />
      {hasDays ? (
        <DataTable
          title="By day"
          heads={['Day', ...HEADS]}
          rows={days.map((row) => [formatDay(row.day), ...getCells(row)])}
        />
      ) : null}
      <p className={dim}>
        Re-read is text the AI kept from an earlier request, which is cheaper. Written includes its
        thinking. API price is what Claude reports the same work would cost without a subscription:
        you are not charged it, but it shows best which step is heavy.
      </p>
      {lost > 0 ? (
        <p className={dim}>
          {plural(lost, 'call')} did not report tokens, usually because of an error or a limit.
        </p>
      ) : null}
    </>
  )
}
