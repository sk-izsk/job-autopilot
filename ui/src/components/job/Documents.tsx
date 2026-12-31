import type { Job } from '@app-types/api'
import * as styles from '@components/job/job.css'
import { Button } from '@components/common/Button'
import { Copyable } from '@components/common/Copyable'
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
    <section className={styles.documents}>
      <div>
        <h3>Resume{job.pages ? ` (${plural(job.pages, 'page')})` : ''}</h3>
        <div className={row}>
          <Button onPress={() => act('show', { file: 'resume.pdf' })}>
            <FileText />
            Open resume
          </Button>
        </div>
      </div>
      {hasCoverFile || job.cover_text ? (
        <div>
          <h3>Cover letter</h3>
          {hasCoverFile ? (
            <div className={row}>
              <Button onPress={() => act('show', { file: 'cover_letter.pdf' })}>
                <FileText />
                Open cover letter
              </Button>
            </div>
          ) : (
            <Copyable text={job.cover_text ?? ''} name="cover letter">
              <pre>{job.cover_text}</pre>
            </Copyable>
          )}
        </div>
      ) : null}
    </section>
  )
}
