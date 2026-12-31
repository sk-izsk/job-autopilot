import * as styles from '@components/board/calendar.css'
import { button, tones } from '@components/common/button.css'
import { iconOnly } from '@components/topBar/topBar.css'
import { useOverview } from '@hooks/useOverview'
import { cx } from '@utils/cn'
import { addDays, addMonths, formatLongDay, formatMonth, getMonthDays } from '@utils/dates'
import { plural } from '@utils/text'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import React, { useLayoutEffect, useRef, useState } from 'react'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const MOVES: Record<string, (day: string) => string> = {
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  ArrowDown: (day) => addDays(day, 7),
  PageUp: (day) => addMonths(day, -1),
  PageDown: (day) => addMonths(day, 1),
}

interface CalendarProps {
  chosen: string
  today: string
  onChoose: (day: string) => void
}

/** Tab reaches one day, and the arrow and Page keys move from there. */
export const Calendar: React.FC<CalendarProps> = ({ chosen, today, onChoose }) => {
  const { jobs } = useOverview()
  const gridRef = useRef<HTMLDivElement>(null)
  // The month buttons change the day too, but must keep the focus themselves.
  const isMovingFocus = useRef(true)
  const [active, setActive] = useState(chosen)
  const counts = Map.groupBy(jobs, (job) => job.day)

  useLayoutEffect(() => {
    if (isMovingFocus.current) {
      gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
    }
  }, [active])

  const move = (to: string, isKey: boolean) => {
    isMovingFocus.current = isKey
    // No job was added in the future.
    setActive(to > today ? today : to)
  }

  return (
    <>
      <div className={styles.head}>
        <strong aria-live="polite">{formatMonth(active)}</strong>
        <button
          type="button"
          className={cx(button, iconOnly)}
          aria-label="Month before"
          onClick={() => move(addMonths(active, -1), false)}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className={cx(button, iconOnly)}
          aria-label="Month after"
          disabled={active.slice(0, 7) === today.slice(0, 7)}
          onClick={() => move(addMonths(active, 1), false)}
        >
          <ChevronRight />
        </button>
      </div>
      <div
        ref={gridRef}
        className={styles.grid}
        role="group"
        aria-label={formatMonth(active)}
        onKeyDown={(event) => {
          const getDay = MOVES[event.key]

          if (getDay) {
            event.preventDefault()
            move(getDay(active), true)
          }
        }}
      >
        {WEEKDAYS.map((name) => (
          <span key={name} className={styles.weekday} aria-hidden="true">
            {name}
          </span>
        ))}
        {getMonthDays(active).map((day) => {
          const count = counts.get(day)?.length ?? 0

          return (
            <button
              key={day}
              type="button"
              className={cx(
                styles.day,
                day.slice(0, 7) !== active.slice(0, 7) && styles.otherMonth,
                count > 0 && styles.hasJobs,
              )}
              tabIndex={day === active ? 0 : -1}
              disabled={day > today}
              aria-label={`${formatLongDay(day)}, ${count > 0 ? plural(count, 'job') : 'no jobs'}`}
              aria-pressed={day === chosen}
              aria-current={day === today ? 'date' : undefined}
              onClick={() => onChoose(day)}
            >
              {Number(day.slice(8))}
            </button>
          )
        })}
      </div>
      <div className={styles.foot}>
        <small>A dot means jobs were added</small>
        <button type="button" className={cx(button, tones.small)} onClick={() => onChoose(today)}>
          Today
        </button>
      </div>
    </>
  )
}
