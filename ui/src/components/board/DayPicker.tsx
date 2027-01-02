import { Calendar } from '@components/board/Calendar'
import { calendar } from '@components/board/calendar.css'
import { button } from '@components/common/button.css'
import { PillGroup } from '@components/common/PillGroup'
import { useToday } from '@hooks/useClock'
import { formatDay } from '@utils/dates'
import type { Day } from '@utils/jobs'
import { CalendarDays } from 'lucide-react'
import React, { useRef, useState } from 'react'

const CALENDAR_ID = 'calendar'
const DAYS = [
  { value: 'today', title: 'Today' },
  { value: 'all', title: 'All days' },
]

interface DayPickerProps {
  jobs: { day?: string | null }[]
  day: Day
  onChoose: (day: Day) => void
  // What happened to the jobs on a day.
  verb?: string
}

export const DayPicker: React.FC<DayPickerProps> = ({ jobs, day, onChoose, verb = 'added' }) => {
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
        onChoose={(value) => onChoose(value === 'all' ? '' : null)}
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
        aria-label={`Show jobs ${verb} on`}
        onToggle={({ newState }) => setIsOpen(newState === 'open')}
      >
        {isOpen ? (
          <Calendar
            jobs={jobs}
            chosen={shown || today}
            today={today}
            verb={verb}
            onChoose={(chosen) => {
              onChoose(chosen === today ? null : chosen)
              calendarRef.current?.hidePopover()
            }}
          />
        ) : null}
      </div>
    </>
  )
}
