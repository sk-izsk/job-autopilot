import { toWebUrl } from '@utils/links'
import type { PropsWithChildren } from 'react'
import React from 'react'

interface ExternalLinkProps extends PropsWithChildren {
  href: string | null | undefined
}

export const ExternalLink: React.FC<ExternalLinkProps> = ({ href, children }) => {
  const url = toWebUrl(href)

  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  ) : (
    <span>{children} (no usable link)</span>
  )
}
