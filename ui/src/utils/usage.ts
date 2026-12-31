import type { UsageNumbers } from '@app-types/api'

/** Null means that the AI did not report it, which is not the same as none. */
export const formatTokens = (count: number | null) => {
  if (count === null) {
    return '?'
  }

  if (count >= 999_500) {
    return `${(count / 1e6).toFixed(1)}M`
  }

  return count >= 1000 ? `${Math.round(count / 1000)}k` : String(count)
}

export const sumTokens = ({ input, cached, output }: UsageNumbers) =>
  (input ?? 0) + (cached ?? 0) + (output ?? 0)

const formatShare = (part: number, whole: number) => `${Math.round((part / (whole || 1)) * 100)}%`

export const formatTotal = (row: UsageNumbers, total: number) =>
  row.known ? `${formatTokens(sumTokens(row))} (${formatShare(sumTokens(row), total)})` : '?'

export const formatCost = (cost: number | null, total: number) =>
  cost === null ? '-' : `$${cost.toFixed(2)} (${formatShare(cost, total)})`
