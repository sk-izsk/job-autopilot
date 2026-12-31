import { Button } from '@components/common/Button'
import { showToast } from '@stores/toastStore'
import { Copy } from 'lucide-react'
import React from 'react'

export const CopyButton: React.FC<{ text: string; name?: string }> = ({ text, name }) => (
  <Button
    aria-label={name && `Copy ${name}`}
    onPress={async () => {
      await navigator.clipboard.writeText(text)
      showToast('Copied', false)
    }}
  >
    <Copy />
    Copy
  </Button>
)
