import { Calendar } from '@components/board/Calendar'
import { calendar } from '@components/board/calendar.css'
import { button } from '@components/common/button.css'
import { PillGroup } from '@components/common/PillGroup'
import { useToday } from '@hooks/useClock'
import { useListStore } from '@stores/listStore'
import { formatDay } from '@utils/dates'
import { CalendarDays } from 'lucide-react'
import React, { useRef, useState } from 'react'

const CALENDAR_ID = 'calendar'
const DAYS = [
  { value: 'today', title: 'Today' },
  { value: 'all', title: 'All days' },
]

interface DayPickerProps {
  jobs: { day?: string | null }[]
}

export const DayPicker: React.FC<DayPickerProps> = ({ jobs }) => {
  const day = useListStore((state) => state.day)
  const setDay = useListStore((state) => state.setDay)
  const today = useToday()
  const calendarRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const shown = day ?? today

  return (
    <>
      <PillGroup
        label="Days"
        options={DAYS}
        chosen={day === '' ? 'all' : shown === today ? 'today' : null}
        onChoose={(value) => setDay(value === 'all' ? '' : null)}
      />
      <button type="button" className={button} popoverTarget={CALENDAR_ID}>
        <CalendarDays />
        {shown ? formatDay(shown) : 'Pick a day'}
      </button>
      <div
        ref={calendarRef}
        id={CALENDAR_ID}
        className={calendar}
        popover="auto"
        role="dialog"
        aria-label="Show jobs added on"
        onToggle={({ newState }) => setIsOpen(newState === 'open')}
      >
        {isOpen ? (
          <Calendar
            jobs={jobs}
            chosen={shown || today}
            today={today}
            onChoose={(chosen) => {
              setDay(chosen === today ? null : chosen)
              calendarRef.current?.hidePopover()
            }}
          />
        ) : null}
      </div>
    </>
  )
}
