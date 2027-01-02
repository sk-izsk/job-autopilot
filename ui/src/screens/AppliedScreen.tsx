import { AppliedFilters } from '@components/applied/AppliedFilters'
import { AppliedTable } from '@components/applied/AppliedTable'
import * as board from '@components/board/board.css'
import { DayPicker } from '@components/board/DayPicker'
import { SearchBox } from '@components/board/SearchBox'
import { useToday } from '@hooks/useClock'
import { useOverview } from '@hooks/useOverview'
import { useListStore } from '@stores/listStore'
import { dim } from '@styles/layout.css'
import { filterApplied, getApplied, NO_FILTERS, type Sort } from '@utils/applied'
import type { Day } from '@utils/jobs'
import { plural, toWords } from '@utils/text'
import React, { useState } from 'react'

/** Everything you applied to, from every day. */
const AppliedScreen: React.FC = () => {
  const { overview, jobs, error } = useOverview()
  const search = useListStore((state) => state.search)
  const [sort, setSort] = useState<Sort>({ key: 'appliedDay', isDown: true })
  const [filters, setFilters] = useState(NO_FILTERS)
  // Its own day, so looking back here does not change the day of the board.
  const [day, setDay] = useState<Day>('')
  const today = useToday()
  const words = toWords(search)
  const all = getApplied(jobs, [], sort)
  const sources = [...new Set(all.map(({ source }) => source).filter(Boolean))].sort()
  const found = filterApplied(getApplied(jobs, words, sort), filters)
  // A search looks through every day, as on the other pages.
  const rows =
    words.length > 0 || day === ''
      ? found
      : found.filter(({ appliedDay }) => appliedDay === (day ?? today))

  return (
    <section aria-labelledby="applied-title">
      <h2 id="applied-title">Applied jobs</h2>
      <p className={dim}>
        Every job you applied to. Search by company, role, place, status or source, and press a
        column title to sort.
      </p>
      <div className={board.tools}>
        <SearchBox />
        <DayPicker
          jobs={found.map(({ appliedDay }) => ({ day: appliedDay }))}
          day={day}
          onChoose={setDay}
          verb="applied to"
        />
        <AppliedFilters filters={filters} sources={sources} onChange={setFilters} />
        {overview ? <span className={dim}>{plural(rows.length, 'job')}</span> : null}
      </div>
      {rows.length > 0 ? (
        <AppliedTable
          rows={rows}
          sort={sort}
          onSort={setSort}
          keepFilesDays={overview?.keepFilesDays}
        />
      ) : (
        <p className={board.empty}>
          {!overview
            ? error
              ? 'The applied jobs could not be read.'
              : 'Loading the applied jobs...'
            : words.length > 0 || (all.length > 0 && Object.values(filters).some(Boolean))
              ? 'No job matches.'
              : day === ''
                ? 'You have not applied to a job yet.'
                : 'You did not apply to a job on this day.'}
        </p>
      )}
    </section>
  )
}

export default AppliedScreen
