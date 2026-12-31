import { button, tones } from '@components/common/button.css'
import { usePress } from '@hooks/usePress'
import { cx } from '@utils/cn'
import React from 'react'

interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  tone?: keyof typeof tones
  onPress?: () => unknown
}

export const Button: React.FC<ButtonProps> = ({
  tone = 'plain',
  onPress,
  className,
  disabled,
  type = 'button',
  children,
  ...rest
}) => {
  const { isBusy, press } = usePress(onPress)
  const isMain = tone === 'go'

  return (
    <button
      {...rest}
      type={type}
      className={cx(button, tones[tone], className)}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      data-magnet={isMain || undefined}
      onClick={() => void press()}
    >
      {isMain ? <span data-magnet-label="">{children}</span> : children}
    </button>
  )
}
