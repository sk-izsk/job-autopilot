import * as styles from '@components/board/board.css'
import { startColumnFrom } from '@hooks/useBoardMotion'
import { useListStore } from '@stores/listStore'
import { cx } from '@utils/cn'
import { dropGhost, liftGhost } from '@utils/dragGhost'
import { setOrigin } from '@utils/origin'
import { GripVertical, type LucideIcon } from 'lucide-react'
import type { PropsWithChildren } from 'react'
import React, { useRef, useState } from 'react'

/** What is in the air: a column by its name, or a job with the column it comes from. */
export type Dragged = { stage: string; jobId?: number } | null

interface BoardColumnProps extends PropsWithChildren {
  stage: string
  Icon: LucideIcon
  count: number
  dragged: Dragged
  onDrag: (dragged: Dragged) => void
  onDropJob: (jobId: number, from?: DOMRect) => void
}

export const BoardColumn: React.FC<BoardColumnProps> = ({
  stage,
  Icon,
  count,
  dragged,
  onDrag,
  onDropJob,
  children,
}) => {
  const ref = useRef<HTMLElement>(null)
  const [isOver, setIsOver] = useState(false)
  const moveColumn = useListStore((state) => state.moveColumn)
  const stepColumn = useListStore((state) => state.stepColumn)
  const canDrop = dragged !== null && dragged.stage !== stage

  return (
    <section
      ref={ref}
      className={cx(styles.column, canDrop && isOver && styles.dropHere)}
      aria-label={stage}
      data-stage={stage}
      onDragOver={(event) => {
        if (canDrop) {
          event.preventDefault()
          setIsOver(true)
        }
      }}
      onDragLeave={({ currentTarget, relatedTarget }) => {
        if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) {
          setIsOver(false)
        }
      }}
      onDrop={(event) => {
        setIsOver(false)

        if (!canDrop) {
          return
        }

        event.preventDefault()
        onDrag(null)
        const from = dropGhost(true)

        if (dragged.jobId === undefined) {
          if (from && ref.current?.parentElement) {
            startColumnFrom(dragged.stage, from, ref.current.parentElement)
          }

          moveColumn(dragged.stage, stage)
        } else {
          setOrigin(event.currentTarget)
          onDropJob(dragged.jobId, from)
        }
      }}
    >
      <h3
        draggable
        onDragStart={(event) => {
          const { dataTransfer } = event
          dataTransfer.effectAllowed = 'move'
          // Firefox only drags something that carries text.
          dataTransfer.setData('text/plain', stage)

          if (ref.current) {
            liftGhost(ref.current, event)
          }

          onDrag({ stage })
        }}
        onDragEnd={() => {
          dropGhost(false)
          onDrag(null)
        }}
      >
        <Icon />
        {stage} <span>{count}</span>
        <button
          type="button"
          className={styles.grip}
          aria-label={`Move ${stage} with the left and right arrow keys`}
          title="Drag, or use the left and right arrow keys"
          onKeyDown={(event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]

            if (step) {
              event.preventDefault()
              stepColumn(stage, step)
            }
          }}
        >
          <GripVertical />
        </button>
      </h3>
      {children}
    </section>
  )
}
