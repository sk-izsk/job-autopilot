import type { Job } from '@app-types/api'
import React from 'react'

export const FitSummary: React.FC<{ job: Job }> = ({ job: { gap_block: fit, pivot } }) => (
  <section>
    <h3>Fit</h3>
    <pre>{fit}</pre>
    {pivot ? <p>Angle: {pivot}</p> : null}
  </section>
)
