import type { Progress } from '@app-types/api'
import { formatDuration } from '@utils/dates'
import { joinParts } from '@utils/text'

interface Work {
  running: boolean
  progress?: Progress | null
  // Jobs being written outside a run, for example after you answered a question.
  writing: number
}

/** What the progress area says, or null when nothing runs. Without a number there is no percentage. */
export const getWork = ({ running, progress, writing }: Work) => {
  if (!running) {
    return writing > 0
      ? {
          pct: null,
          text: `Writing ${writing} application${writing > 1 ? 's' : ''}, about 5 minutes each`,
        }
      : null
  }

  if (!progress) {
    return { pct: null, text: 'Working. The percentage shows from your next run.' }
  }

  const { pct, text, done, total } = progress

  return { pct, text: `${text}${total ? `, ${done} of ${total} done` : ''}` }
}

/** Time left comes from how fast this run is writing, so it needs one finished application. */
export const getTimes = (progress: Progress | null | undefined, now: number) => {
  if (!progress) {
    return ''
  }

  const { text, done, total, at, began, since } = progress
  const left =
    text === 'Writing applications' && done && at && began
      ? ((at - began) / done) * (total - done) - (now - at)
      : 0

  return joinParts(
    left > 60_000 && `about ${Math.round(left / 60_000)} min left`,
    since !== undefined && `running ${formatDuration(now - since)}`,
  )
}
