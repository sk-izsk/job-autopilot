import type { Job } from '@app-types/api'
import { Button } from '@components/common/Button'
import { CopyButton } from '@components/common/CopyButton'
import { useJobAction } from '@hooks/useJobAction'
import { row } from '@styles/layout.css'
import { plural } from '@utils/text'
import { FileText } from 'lucide-react'
import React from 'react'

/** The documents open in the Mac's own viewer. Some browsers download a PDF instead of showing it. */
export const Documents: React.FC<{ job: Job }> = ({ job }) => {
  const act = useJobAction(job.id)
  const hasCoverFile = job.files.includes('cover_letter.pdf')

  return (
    <section>
      <h3>Resume{job.pages ? ` (${plural(job.pages, 'page')})` : ''}</h3>
      <div className={row}>
        <Button onPress={() => act('show', { file: 'resume.pdf' })}>
          <FileText />
          Open resume
        </Button>
      </div>
      {hasCoverFile || job.cover_text ? <h3>Cover letter</h3> : null}
      {hasCoverFile ? (
        <div className={row}>
          <Button onPress={() => act('show', { file: 'cover_letter.pdf' })}>
            <FileText />
            Open cover letter
          </Button>
        </div>
      ) : job.cover_text ? (
        <>
          <pre>{job.cover_text}</pre>
          <CopyButton text={job.cover_text} />
        </>
      ) : null}
    </section>
  )
}
