import * as styles from '@components/applied/applied.css'
import { Button } from '@components/common/Button'
import { field } from '@styles/layout.css'
import { type Filters, NO_ANSWER, NO_FILTERS, OUTCOMES, SCORES } from '@utils/applied'
import { cx } from '@utils/cn'
import { X } from 'lucide-react'
import React from 'react'

interface AppliedFiltersProps {
  filters: Filters
  sources: string[]
  onChange: (filters: Filters) => void
}

export const AppliedFilters: React.FC<AppliedFiltersProps> = ({ filters, sources, onChange }) => {
  const menus = [
    {
      key: 'outcome',
      label: 'Filter by status',
      all: 'Any status',
      options: [NO_ANSWER, ...OUTCOMES],
    },
    {
      key: 'score',
      label: 'Filter by score',
      all: 'Any score',
      options: SCORES.map(({ title }) => title),
    },
    { key: 'source', label: 'Filter by source', all: 'Any source', options: sources },
  ] as const

  return (
    <>
      {menus.map(({ key, label, all, options }) => (
        <select
          key={key}
          className={cx(field, styles.filter)}
          aria-label={label}
          value={filters[key]}
          onChange={({ target }) => onChange({ ...filters, [key]: target.value })}
        >
          <option value="">{all}</option>
          {options.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      ))}
      {Object.values(filters).some(Boolean) ? (
        <Button onPress={() => onChange(NO_FILTERS)}>
          <X />
          Clear filters
        </Button>
      ) : null}
    </>
  )
}
