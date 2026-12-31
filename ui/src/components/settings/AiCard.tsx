import type { Engine, Settings } from '@app-types/api'
import { AiChooser } from '@components/settings/AiChooser'
import { Option } from '@components/settings/Option'
import { Pick } from '@components/settings/Pick'
import { SettingsCard } from '@components/settings/SettingsCard'
import { StepSetting } from '@components/settings/StepSetting'
import type { SettingsForm } from '@hooks/useSettingsForm'
import { dim } from '@styles/layout.css'
import { ENGINE_NAMES } from '@utils/settings'
import React from 'react'

interface AiCardProps {
  form: SettingsForm
  engines: Engine[]
  settings: Settings
}

export const AiCard: React.FC<AiCardProps> = ({ form, engines, settings }) => {
  const { simple, advanced, steps } = form.draft
  const { easyBackup, stepNames } = settings

  return (
    <SettingsCard
      title="AI"
      note={advanced ? 'Each step uses its own AI' : 'One AI does all the work'}
    >
      {advanced ? null : (
        <Option title="Your AI" note="Scores jobs and writes your applications">
          <div>
            <AiChooser
              name="Your AI"
              isWriter
              engines={engines}
              value={simple}
              onChange={(value) => void form.save({ simple: value })}
            />
            {easyBackup ? (
              <p className={dim}>
                When it hits its limit or does not answer, {ENGINE_NAMES[easyBackup.engine]} takes
                over.
              </p>
            ) : null}
          </div>
        </Option>
      )}
      <Option title="Advanced">
        <Pick
          title="Use a different AI for each step"
          note="Every step gets its own provider, model, effort and backup. The bars show roughly how much of a run each step uses"
          isPicked={advanced}
          onPick={(isPicked) => void form.save({ advanced: isPicked })}
        />
      </Option>
      {advanced
        ? Object.entries(steps).map(([task, step]) => (
            <StepSetting
              key={task}
              task={task}
              name={stepNames[task] ?? task}
              engines={engines}
              step={step}
              onSave={(next) => form.saveStep(task, next)}
            />
          ))
        : null}
    </SettingsCard>
  )
}
