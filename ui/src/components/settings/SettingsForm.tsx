import type { Engine, SendMode, Settings } from '@app-types/api'
import { Button } from '@components/common/Button'
import { AiCard } from '@components/settings/AiCard'
import { ApifyCard } from '@components/settings/ApifyCard'
import { ExtensionCard } from '@components/settings/ExtensionCard'
import { NumberSetting } from '@components/settings/NumberSetting'
import { Option } from '@components/settings/Option'
import { Pick } from '@components/settings/Pick'
import { SettingsCard } from '@components/settings/SettingsCard'
import * as styles from '@components/settings/settings.css'
import { useCommit } from '@hooks/useCommit'
import { useSettingsForm } from '@hooks/useSettingsForm'
import { dim, field, warning } from '@styles/layout.css'
import { countGoodEnough } from '@utils/settings'
import { plural } from '@utils/text'
import React, { useRef } from 'react'

const PROFILES = [
  { name: 'engineering', title: 'Developer' },
  { name: 'support', title: 'Tech support' },
]
const SEND_MODES: { mode: SendMode; title: string; note: string }[] = [
  { mode: 'ask', title: 'Ask me first', note: 'Sends only after you approve' },
  {
    mode: 'auto',
    title: 'Automatic',
    note: 'Sends every complete one by itself during a run, also those already ready. Leaves you missing answers, agreements and CAPTCHAs',
  },
  { mode: 'practice', title: 'Practice', note: 'Fills forms, never sends' },
]

const describeWaiting = (settings: Settings) =>
  [
    `${plural(countGoodEnough(settings), 'waiting job scores', 'waiting jobs score')} high enough now.`,
    ...Object.entries(settings.ownCutoffs ?? {}).map(
      ([source, score]) => `${source[0].toUpperCase()}${source.slice(1)} jobs count from ${score}.`,
    ),
  ].join(' ')

interface SettingsFormProps {
  settings: Settings
  engines: Engine[]
}

export const SettingsForm: React.FC<SettingsFormProps> = ({ settings, engines }) => {
  const form = useSettingsForm(settings)
  const sheetRef = useRef<HTMLInputElement>(null)
  const { profiles, usRemote, limit, minScore, send, sheetUrl } = form.draft

  useCommit(sheetRef, (value) => void form.save({ sheetUrl: value }))

  return (
    <div className={styles.settings}>
      <div className={styles.head}>
        <h2>Settings</h2>
        <div className={styles.saving}>
          <span className={form.hasProblem ? warning : dim} role="status">
            {form.status}
          </span>
          <Button tone="go" onPress={form.saveAll}>
            Save
          </Button>
        </div>
      </div>
      <SettingsCard title="Jobs" note="What to look for and what is worth applying to">
        <Option title="Kind of job">
          {PROFILES.map(({ name, title }) => (
            <Pick
              key={name}
              title={title}
              isPicked={profiles.includes(name)}
              onPick={(isPicked) =>
                void form.save({
                  profiles: PROFILES.map((profile) => profile.name).filter((other) =>
                    other === name ? isPicked : profiles.includes(other),
                  ),
                })
              }
            />
          ))}
        </Option>
        <Option title="US remote jobs" note="Untick for Canada or worldwide only">
          <Pick
            title="Include them"
            isPicked={usRemote}
            onPick={(isPicked) => void form.save({ usRemote: isPicked })}
          />
        </Option>
        <Option title="Applications per run" note="Fewer when not enough jobs are worth it">
          <NumberSetting
            label="Applications per run"
            min={1}
            max={200}
            shortcuts={[10, 20, 30, 50]}
            value={limit}
            onType={(value) => form.change({ limit: value })}
            onSave={(value) => form.saveNumber('limit', value)}
          />
        </Option>
        <Option title="Lowest score" note="0 to 100. Jobs below this are never written">
          <NumberSetting
            label="Lowest score"
            min={0}
            max={100}
            shortcuts={[50, 60, 70, 80]}
            value={minScore}
            onType={(value) => form.change({ minScore: value })}
            onSave={(value) => form.saveNumber('minScore', value)}
          />
          <p className={dim}>{describeWaiting(settings)}</p>
        </Option>
      </SettingsCard>
      <SettingsCard title="Sending" note="What happens when an application is ready">
        <Option title="When complete">
          {SEND_MODES.map(({ mode, title, note }) => (
            <Pick
              key={mode}
              name="send"
              title={title}
              note={note}
              isPicked={send === mode}
              onPick={() => void form.save({ send: mode })}
            />
          ))}
        </Option>
      </SettingsCard>
      <AiCard form={form} engines={engines} settings={settings} />
      <ApifyCard />
      <ExtensionCard />
      <SettingsCard
        title="Google Sheet"
        note="Optional. Without this, the Google Sheet button opens a new, empty sheet each time"
      >
        <Option
          title="Always open this sheet"
          note="Open the sheet you keep your applications in, copy its address from the top of the browser, and paste it here"
        >
          <input
            ref={sheetRef}
            className={field}
            type="url"
            placeholder="https://docs.google.com/spreadsheets/d/..."
            aria-label="Link to your Google Sheet"
            value={sheetUrl}
            onChange={(event) => form.change({ sheetUrl: event.target.value })}
          />
        </Option>
      </SettingsCard>
    </div>
  )
}
