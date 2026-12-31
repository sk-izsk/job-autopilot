import * as styles from '@components/board/board.css'
import { useListStore } from '@stores/listStore'
import { Search } from 'lucide-react'
import React from 'react'

export const SearchBox: React.FC = () => {
  const search = useListStore((state) => state.search)
  const setSearch = useListStore((state) => state.setSearch)

  return (
    <label className={styles.search}>
      <Search />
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
