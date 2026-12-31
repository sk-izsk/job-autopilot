import type { AiChoice, Engine, EngineName } from '@app-types/api'
import * as styles from '@components/settings/settings.css'
import { field } from '@styles/layout.css'
import {
  ENGINE_NAMES,
  findModel,
  fitEffort,
  getEfforts,
  getFirstChoice,
  getModelName,
  groupModels,
} from '@utils/settings'
import React, { useState } from 'react'

// No model has a line break in its name.
const OTHER = '\n'
const LONG_LIST = 40
const WRITING_CONTEXT = 80_000

interface AiChooserProps {
  name: string
  // This AI writes the applications, which needs room for a long text.
  isWriter: boolean
  engines: Engine[]
  value: AiChoice
  onChange: (value: AiChoice) => void
}

export const AiChooser: React.FC<AiChooserProps> = ({
  name,
  isWriter,
  engines,
  value,
  onChange,
}) => {
  const [filter, setFilter] = useState('')
  const [mode, setMode] = useState<'list' | 'typing' | 'typed'>('list')
  const models = engines.find((engine) => engine.name === value.engine)?.models ?? []
  const model = findModel(engines, value)
  const efforts = getEfforts(model, value.effort)

  const chooseEngine = (engineName: string) => {
    const engine = engines.find((item) => item.name === (engineName as EngineName))

    if (engine) {
      setFilter('')
      setMode('list')
      onChange(getFirstChoice(engine))
    }
  }

  const chooseModel = (id: string) => {
    if (id !== value.model) {
      onChange(fitEffort(engines, { ...value, model: id }))
    }
  }

  return (
    <div className={styles.chooser}>
      <label className={styles.choice}>
        Provider
        <select
          className={field}
          aria-label={`${name}: Provider`}
          value={value.engine}
          onChange={(event) => chooseEngine(event.target.value)}
        >
          {engines.map((engine) => (
            <option
              key={engine.name}
              value={engine.name}
              disabled={!engine.installed && engine.name !== value.engine}
            >
              {ENGINE_NAMES[engine.name] ?? engine.name}
              {engine.installed ? '' : ' (not installed)'}
            </option>
          ))}
        </select>
      </label>
      <div className={styles.choice}>
        <span aria-hidden="true">Model</span>
        {mode === 'typing' ? (
          <input
            className={field}
            autoFocus
            placeholder="Exact model name"
            aria-label={`${name}: exact model name`}
            defaultValue={value.model}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                chooseModel(event.currentTarget.value.trim())
                setMode('typed')
              }
            }}
            onBlur={(event) => {
              chooseModel(event.target.value.trim())
              setMode('list')
            }}
          />
        ) : (
          <select
            className={field}
            // After Enter the name field is gone, so the focus comes back here.
            autoFocus={mode === 'typed'}
            aria-label={`${name}: Model`}
            value={value.model}
            onChange={({ target }) =>
              target.value === OTHER ? setMode('typing') : chooseModel(target.value)
            }
          >
            {value.model ? null : <option value="">Your default model</option>}
            {/* A model you typed stays chosen, also when the list does not have it. */}
            {value.model && !model ? <option value={value.model}>{value.model}</option> : null}
            {groupModels(models, value.model, filter).map(({ title, models: found }) => {
              const options = found.map((item) => (
                <option key={item.id} value={item.id}>
                  {getModelName(value.engine, item)}
                </option>
              ))

              return title ? (
                <optgroup key={title} label={title}>
                  {options}
                </optgroup>
              ) : (
                options
              )
            })}
            <option value={OTHER}>Another model...</option>
          </select>
        )}
        {models.length > LONG_LIST ? (
          <input
            className={field}
            type="search"
            placeholder={`Filter these ${models.length} models`}
            aria-label={`${name}: search models`}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        ) : null}
      </div>
      <label className={styles.choice}>
        Effort
        <select
          className={field}
          aria-label={`${name}: Effort`}
          disabled={efforts.length === 0}
          value={value.effort}
          onChange={(event) => onChange({ ...value, effort: event.target.value })}
        >
          <option value="">default</option>
          {efforts.map((effort) => (
            <option key={effort}>{effort}</option>
          ))}
        </select>
      </label>
      {model?.free ? (
        <small className={styles.hint}>
          Free models may keep what you send, and that includes your resume.
        </small>
      ) : null}
      {isWriter && model?.context && model.context < WRITING_CONTEXT ? (
        <small className={styles.hint}>
          Writing needs a model that can read about 80,000 tokens. This one is too small.
        </small>
      ) : null}
    </div>
  )
}
