import * as styles from '@components/board/board.css'
import { PillGroup } from '@components/common/PillGroup'
import { useToday } from '@hooks/useClock'
import { useListStore } from '@stores/listStore'
import { field } from '@styles/layout.css'
import { cx } from '@utils/cn'
import React, { useEffect, useRef } from 'react'

const DAYS = [
  { value: 'today', title: 'Today' },
  { value: 'all', title: 'All days' },
]

export const DayPicker: React.FC = () => {
  const day = useListStore((state) => state.day)
  const setDay = useListStore((state) => state.setDay)
  const today = useToday()
  const dateRef = useRef<HTMLInputElement>(null)
  const shown = day ?? today

  // While you type a date the field has no date yet, and must not be filled in for you.
  useEffect(() => {
    if (dateRef.current && dateRef.current !== document.activeElement) {
      dateRef.current.value = shown
    }
  }, [shown])

  return (
    <>
      <PillGroup
        label="Days"
        options={DAYS}
        chosen={day === '' ? 'all' : shown === today ? 'today' : null}
        onChoose={(value) => setDay(value === 'all' ? '' : null)}
      />
      <input
        ref={dateRef}
        className={cx(field, styles.date)}
        type="date"
        aria-label="Show jobs added on"
        defaultValue={shown}
        onChange={(event) => setDay(event.target.value || null)}
      />
    </>
  )
}
