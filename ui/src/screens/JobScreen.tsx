import { Handoff } from '@components/common/Handoff'
import { JobPage } from '@components/job/JobPage'
import { useOverview } from '@hooks/useOverview'
import { PATHS } from '@routes/paths'
import React from 'react'
import { Navigate, useParams } from 'react-router'

const JobScreen: React.FC = () => {
  const { id } = useParams()
  const { overview, jobs } = useOverview()
  const job = jobs.find((item) => String(item.id) === id)

  // Skipped, or an old link.
  if (overview && !job) {
    return <Navigate to={PATHS.home} replace />
  }

  return (
    <Handoff isReady={Boolean(job)} text="Loading the job...">
      {job ? <JobPage key={job.id} job={job} /> : null}
    </Handoff>
  )
}

export default JobScreen
