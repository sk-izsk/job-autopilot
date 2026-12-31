import { Button } from '@components/common/Button'
import * as styles from '@components/settings/settings.css'
import { useCommit } from '@hooks/useCommit'
import { field } from '@styles/layout.css'
import { cx } from '@utils/cn'
import React, { useRef } from 'react'

interface NumberSettingProps {
  label: string
  min: number
  max: number
  shortcuts: number[]
  value: string
  onType: (value: string) => void
  onSave: (value: string) => Promise<unknown>
}

/** Any number can be typed. The buttons are only shortcuts. */
export const NumberSetting: React.FC<NumberSettingProps> = ({
  label,
  min,
  max,
  shortcuts,
  value,
  onType,
  onSave,
}) => {
  const ref = useRef<HTMLInputElement>(null)

  useCommit(ref, (typed) => void onSave(typed))

  return (
    <>
      <input
        ref={ref}
        className={cx(field, styles.number)}
        type="number"
        min={min}
        max={max}
        aria-label={label}
        value={value}
        onChange={(event) => onType(event.target.value)}
      />
      {shortcuts.map((shortcut) => (
        <Button
          key={shortcut}
          aria-pressed={value === String(shortcut)}
          onPress={() => onSave(String(shortcut))}
        >
          {shortcut}
        </Button>
      ))}
    </>
  )
}
