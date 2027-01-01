import { button, hold, holdTones, tones } from '@components/common/button.css'
import { usePress } from '@hooks/usePress'
import { showToast } from '@stores/toastStore'
import { cx } from '@utils/cn'
import { playSound } from '@utils/sounds'
import React, { useEffect, useEffectEvent, useRef, useState } from 'react'

const HOLD_TIME = 900
const SECOND_PRESS_TIME = 5000

interface HoldButtonProps {
  tone?: keyof typeof tones
  disabled?: boolean
  className?: string
  // For a button that is only an icon.
  label?: string
  onConfirm: () => unknown
  // Starts with "Hold to", so it says how it works.
  children: React.ReactNode
}

/**
 * For what cannot be undone: it only happens when you keep the button pressed, with the mouse,
 * a finger, Space or Enter. A screen reader cannot hold, so there two presses do the same.
 */
export const HoldButton: React.FC<HoldButtonProps> = ({
  tone = 'plain',
  disabled,
  className,
  label,
  onConfirm,
  children,
}) => {
  const { isBusy, press } = usePress(onConfirm)
  const [isHolding, setIsHolding] = useState(false)
  const lastPress = useRef(0)
  const confirm = useEffectEvent(() => {
    setIsHolding(false)
    playSound('done')
    void press()
  })

  useEffect(() => {
    if (!isHolding) {
      return
    }

    const timer = setTimeout(confirm, HOLD_TIME)
    const letGo = () => setIsHolding(false)
    const events = ['pointerup', 'pointercancel', 'keyup', 'blur']

    events.forEach((name) => window.addEventListener(name, letGo))

    return () => {
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, letGo))
    }
  }, [isHolding])

  const pressWithoutHolding = () => {
    if (Date.now() - lastPress.current < SECOND_PRESS_TIME) {
      lastPress.current = 0
      playSound('done')
      void press()
      return
    }

    lastPress.current = Date.now()
    showToast('Press it once more to confirm', false)
  }

  return (
    <button
      type="button"
      className={cx(button, tones[tone], hold, holdTones[tone], className)}
      aria-label={label}
      title={label}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      data-holding={isHolding}
      onPointerDown={(event) => {
        if (event.button === 0) {
          setIsHolding(true)
        }
      }}
      onPointerLeave={() => setIsHolding(false)}
      onBlur={() => setIsHolding(false)}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') {
          // No click follows, so what is left are the clicks a screen reader makes.
          event.preventDefault()

          if (!event.repeat) {
            setIsHolding(true)
          }
        }
      }}
      onKeyUp={(event) => {
        if (event.key === ' ') {
          event.preventDefault()
        }
      }}
      onClick={(event) => {
        // A mouse or a finger counts its clicks. Zero means that no pointer was used.
        if (event.detail === 0) {
          pressWithoutHolding()
        }
      }}
    >
      {children}
    </button>
  )
}
