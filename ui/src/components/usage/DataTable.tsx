import * as styles from '@components/usage/usage.css'
import React from 'react'

interface DataTableProps {
  title: string
  heads: string[]
  rows: (string | number)[][]
}

export const DataTable: React.FC<DataTableProps> = ({ title, heads, rows }) => (
  <div className={styles.wide} role="region" aria-label={title} tabIndex={0}>
    <table className={styles.table}>
      <caption>{title}</caption>
      <thead>
        <tr>
          {heads.map((head) => (
            <th key={head} scope="col">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([first, ...cells]) => (
          <tr key={`${first} ${cells[0]}`}>
            <th scope="row">{first}</th>
            {cells.map((cell, index) => (
              <td key={heads[index + 1]}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
