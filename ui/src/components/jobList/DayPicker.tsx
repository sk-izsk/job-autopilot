import { Button } from '@components/common/Button'
import * as styles from '@components/jobList/jobList.css'
import { useToday } from '@hooks/useClock'
import { useListStore } from '@stores/listStore'
import { field } from '@styles/layout.css'
import React, { useEffect, useRef } from 'react'

export const DayPicker: React.FC = () => {
  const { day, setDay } = useListStore()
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
    <div className={styles.dayTools}>
      <input
        ref={dateRef}
        className={field}
        type="date"
        aria-label="Show jobs added on"
        defaultValue={shown}
        onChange={(event) => setDay(event.target.value || null)}
      />
      <Button
        className={styles.allDays}
        aria-pressed={day === ''}
        onPress={() => setDay(day === '' ? null : '')}
      >
        {day === '' ? 'Today' : 'All days'}
      </Button>
    </div>
  )
}
