import { Button } from '@components/common/Button'
import { copyable, inside } from '@components/common/button.css'
import { showToast } from '@stores/toastStore'
import { Copy } from 'lucide-react'
import type { PropsWithChildren } from 'react'
import React from 'react'

interface CopyableProps extends PropsWithChildren {
  text: string
  name: string
}

/** A field or a text with a copy icon in its corner. An empty one has nothing to copy. */
export const Copyable: React.FC<CopyableProps> = ({ text, name, children }) => (
  <div className={copyable}>
    {children}
    {text ? (
      <Button
        className={inside}
        aria-label={`Copy ${name}`}
        title="Copy"
        onPress={async () => {
          await navigator.clipboard.writeText(text)
          showToast('Copied', false)
        }}
      >
        <Copy />
      </Button>
    ) : null}
  </div>
)
