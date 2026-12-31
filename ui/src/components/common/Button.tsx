import { button, tones } from '@components/common/button.css'
import { showToast } from '@stores/toastStore'
import { cx } from '@utils/cn'
import React, { useRef, useState } from 'react'

interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  tone?: keyof typeof tones
  onPress?: () => unknown
}

/** Waits for what it started. Until then a second click does nothing, so nothing is sent twice. */
export const Button: React.FC<ButtonProps> = ({
  tone = 'plain',
  onPress,
  className,
  disabled,
  type = 'button',
  ...rest
}) => {
  // Two quick clicks both come before React draws the button as disabled.
  const isBusyNow = useRef(false)
  const [isBusy, setIsBusy] = useState(false)

  const press = async () => {
    if (!onPress || isBusyNow.current) {
      return
    }

    isBusyNow.current = true
    setIsBusy(true)

    try {
      await onPress()
    } catch (error) {
      showToast((error as Error).message)
    } finally {
      isBusyNow.current = false
      setIsBusy(false)
    }
  }

  return (
    <button
      {...rest}
      type={type}
      className={cx(button, tones[tone], className)}
      disabled={disabled || isBusy}
      onClick={() => void press()}
    />
  )
}
