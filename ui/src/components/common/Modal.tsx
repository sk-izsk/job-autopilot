import { button } from '@components/common/button.css'
import * as styles from '@components/common/modal.css'
import { iconOnly } from '@components/topBar/topBar.css'
import { closeModal, type ModalName, useModalStore } from '@stores/modalStore'
import { cx } from '@utils/cn'
import { X } from 'lucide-react'
import type { PropsWithChildren } from 'react'
import React, { useId, useLayoutEffect, useRef } from 'react'

interface ModalProps extends PropsWithChildren {
  name: ModalName
  title: string
}

/** The browser closes it with Escape, keeps Tab inside and gives the focus back. */
export const Modal: React.FC<ModalProps> = ({ name, title, children }) => {
  const isOpen = useModalStore(({ open }) => open === name)

  return isOpen ? <OpenModal title={title}>{children}</OpenModal> : null
}

const OpenModal: React.FC<PropsWithChildren<{ title: string }>> = ({ title, children }) => {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // A layout effect still runs before the window leaves the page, or the focus would be lost.
  useLayoutEffect(() => {
    const dialog = ref.current

    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('[data-first]')?.focus()

    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={styles.modal}
      aria-labelledby={titleId}
      onCancel={closeModal}
      onMouseDown={(event) => {
        // A press on the dark part around the window also arrives here.
        if (event.target === event.currentTarget && isOutside(event)) {
          closeModal()
        }
      }}
    >
      <div className={styles.head}>
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className={cx(button, iconOnly)}
          aria-label="Close"
          onClick={closeModal}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}

const isOutside = ({ currentTarget, clientX, clientY }: React.MouseEvent) => {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect()

  return clientX < left || clientX > right || clientY < top || clientY > bottom
}
