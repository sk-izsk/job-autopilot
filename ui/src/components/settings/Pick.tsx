import { pick, toggle } from '@styles/layout.css'
import React from 'react'

interface PickProps {
  title: string
  note?: string
  isPicked: boolean
  onPick: (isPicked: boolean) => void
  // Of the choices with the same name only one can be picked.
  name?: string
}

export const Pick: React.FC<PickProps> = ({ title, note, isPicked, onPick, name }) => (
  <label className={pick}>
    <input
      className={name ? undefined : toggle}
      type={name ? 'radio' : 'checkbox'}
      name={name}
      checked={isPicked}
      onChange={(event) => onPick(event.target.checked)}
    />
    <span>
      {title}
      {note ? <small>{note}</small> : null}
    </span>
  </label>
)
