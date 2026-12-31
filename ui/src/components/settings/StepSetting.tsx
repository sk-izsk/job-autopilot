import type { Engine, StepChoice } from '@app-types/api'
import { Button } from '@components/common/Button'
import { AiChooser } from '@components/settings/AiChooser'
import { Option } from '@components/settings/Option'
import * as styles from '@components/settings/settings.css'
import { row } from '@styles/layout.css'
import { ENGINE_NAMES, getFirstChoice, STEP_NOTES, STEP_SHARES } from '@utils/settings'
import React from 'react'

interface StepSettingProps {
  task: string
  name: string
  engines: Engine[]
  step: StepChoice
  onSave: (step: StepChoice) => Promise<unknown>
}

export const StepSetting: React.FC<StepSettingProps> = ({ task, name, engines, step, onSave }) => {
  const { backup } = step
  const share = STEP_SHARES[task]
  const isWriter = task === 'writing'

  const addBackup = () => {
    const engine =
      engines.find(({ name: other, installed }) => installed && other !== step.engine) ?? engines[0]

    return onSave({ ...step, backup: getFirstChoice(engine) })
  }

  return (
    <Option
      title={name}
      note={STEP_NOTES[task]}
      extra={
        share ? (
          <span className={styles.share}>
            {share.text}
            <progress aria-hidden="true" max={100} value={share.percent} />
          </span>
        ) : null
      }
    >
      <div>
        <AiChooser
          name={name}
          isWriter={isWriter}
          engines={engines}
          value={step}
          onChange={(value) => void onSave({ ...value, backup })}
        />
        <details className={styles.backup}>
          <summary>
            {backup
              ? `Backup: ${ENGINE_NAMES[backup.engine]}, ${backup.model || 'default model'}`
              : 'No backup'}
          </summary>
          {backup ? (
            <>
              <AiChooser
                name={`${name}, backup`}
                isWriter={isWriter}
                engines={engines}
                value={backup}
                onChange={(value) => void onSave({ ...step, backup: value })}
              />
              <div className={row}>
                <Button onPress={() => onSave({ ...step, backup: null })}>Remove the backup</Button>
              </div>
            </>
          ) : (
            <Button onPress={addBackup}>Add a backup</Button>
          )}
        </details>
      </div>
    </Option>
  )
}
