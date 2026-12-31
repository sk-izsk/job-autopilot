import { button } from '@components/common/button.css'
import * as styles from '@components/topBar/topBar.css'
import { useSoundStore } from '@stores/soundStore'
import { cx } from '@utils/cn'
import { Volume2, VolumeX } from 'lucide-react'
import React from 'react'

export const SoundButton: React.FC = () => {
  const { isOn, toggle } = useSoundStore()
  const Icon = isOn ? Volume2 : VolumeX

  return (
    <button
      type="button"
      className={cx(button, styles.iconOnly)}
      aria-label="Sounds"
      aria-pressed={isOn}
      title={isOn ? 'Sounds are on (M)' : 'Sounds are off (M)'}
      onClick={toggle}
    >
      <Icon />
    </button>
  )
}
