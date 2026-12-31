import * as styles from '@components/board/board.css'
import { useListStore } from '@stores/listStore'
import React from 'react'

export const SearchBox: React.FC = () => {
  const search = useListStore((state) => state.search)
  const setSearch = useListStore((state) => state.setSearch)

  return (
    <label className={styles.search}>
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="9" cy="9" r="6" />
        <path d="m14 14 4 4" />
      </svg>
      <input
        type="search"
        placeholder="Search all days"
        aria-label="Search all days"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
    </label>
  )
}
