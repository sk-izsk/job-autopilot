import { useMarkGlide } from '@hooks/useMarkGlide'
import { pill, pills } from '@styles/layout.css'
import React, { useRef } from 'react'

interface PillGroupProps<Value extends string | number> {
  label: string
  options: { value: Value; title: string }[]
  chosen: Value | null
  onChoose: (value: Value) => void
}

/** A few choices next to each other. The mark slides to the one you press. */
export const PillGroup = <Value extends string | number>({
  label,
  options,
  chosen,
  onChoose,
}: PillGroupProps<Value>): React.ReactElement => {
  const ref = useRef<HTMLDivElement>(null)

  useMarkGlide(ref, String(chosen))

  return (
    <div ref={ref} className={pills} role="group" aria-label={label}>
      {options.map(({ value, title }) => (
        <button
          key={value}
          type="button"
          className={pill}
          aria-pressed={value === chosen}
          onClick={() => onChoose(value)}
        >
          {title}
        </button>
      ))}
    </div>
  )
}
