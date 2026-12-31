import { JobPage } from '@components/job/JobPage'
import { useOverview } from '@hooks/useOverview'
import { PATHS } from '@routes/paths'
import { dim } from '@styles/layout.css'
import React from 'react'
import { Navigate, useParams } from 'react-router'

const JobScreen: React.FC = () => {
  const { id } = useParams()
  const { overview, jobs } = useOverview()
  const job = jobs.find((item) => String(item.id) === id)

  if (job) {
    return <JobPage key={job.id} job={job} />
  }

  // Skipped, or an old link.
  return overview ? <Navigate to={PATHS.home} replace /> : <p className={dim}>Loading the job...</p>
}

export default JobScreen
