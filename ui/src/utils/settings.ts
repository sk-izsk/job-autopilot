import type { AiChoice, Engine, EngineName, Model, Settings } from '@app-types/api'
import { toWords } from '@utils/text'

export const ENGINE_NAMES: Record<EngineName, string> = {
  claude: 'Claude',
  codex: 'ChatGPT (Codex)',
  gemini: 'Gemini',
  opencode: 'OpenCode',
}

export const STEP_NOTES: Record<string, string> = {
  firstLook: 'Reads the title and first lines of new jobs',
  ranking: 'Reads the whole posting and gives the score',
  webSearch: 'Finds the employer’s own page and email domain',
  companyResearch: 'Writes a short note about the company',
  writing: 'Resume, cover letter and answers. Employers read this one',
}

// Rough share of a run's tokens, estimated for 20 applications. Token use has the real numbers.
export const STEP_SHARES: Record<string, { percent: number; text: string }> = {
  writing: { percent: 60, text: 'Most tokens: about 60%' },
  companyResearch: { percent: 27, text: 'Second most: about 27%' },
  ranking: { percent: 8, text: 'Few tokens: about 8%' },
  firstLook: { percent: 5, text: 'Few tokens: about 5%' },
  webSearch: { percent: 1, text: 'Least tokens: only runs when needed' },
}

/** How many waiting jobs would be written with these settings. */
export const countGoodEnough = ({ scored, profiles, minScore, usRemote }: Settings) =>
  scored.filter(
    ({ profile, score, own, us }) =>
      profiles.includes(profile) && score >= (own ?? minScore) && (!us || usRemote),
  ).length

export const countOlder = ({ waiting }: Settings) =>
  Object.values(waiting).reduce((sum, { fresh }) => sum + fresh, 0)

const ALL_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']

export const findModel = (engines: Engine[], { engine, model }: AiChoice) =>
  engines.find(({ name }) => name === engine)?.models.find(({ id }) => id === model)

const getStartEffort = (model: Model | undefined) =>
  model?.efforts.includes('medium') ? 'medium' : ''

/** Keeps the effort when the new model has it. For a typed model nobody knows, so it stays. */
export const fitEffort = (engines: Engine[], choice: AiChoice): AiChoice => {
  const model = findModel(engines, choice)

  return model && !model.efforts.includes(choice.effort)
    ? { ...choice, effort: getStartEffort(model) }
    : choice
}

export const getEfforts = (model: Model | undefined, effort: string) => [
  ...new Set([...(model ? model.efforts : ALL_EFFORTS), effort].filter(Boolean)),
]

export const getFirstChoice = ({ name, models }: Engine): AiChoice => ({
  engine: name,
  model: models[0]?.id ?? '',
  effort: getStartEffort(models[0]),
})

const OWN_COMPUTER = 'On your own computer: '
const LOCAL_SERVER = 'Local server, may forward to the cloud: '
const OPENCODE_GO = 'OpenCode Go'

const getModelGroup = ({ provider, local }: Model) => {
  if (!provider) {
    return ''
  }

  if (local) {
    return `${/^(lmstudio|ollama)$/.test(provider) ? OWN_COMPUTER : LOCAL_SERVER}${provider}`
  }

  return provider === 'opencode-go' ? OPENCODE_GO : provider
}

const getRank = (title: string) =>
  title.startsWith(OWN_COMPUTER)
    ? 0
    : title === OPENCODE_GO
      ? 1
      : title.startsWith(LOCAL_SERVER)
        ? 2
        : 3

/** The models to choose from. The chosen one stays in the list whatever the filter says. */
export const groupModels = (models: Model[], chosen: string, filter: string) => {
  const words = toWords(filter)
  const found = models.filter(({ id, name = '' }) => {
    const text = `${id} ${name}`.toLowerCase()

    return id === chosen || words.every((word) => text.includes(word))
  })

  return [...Map.groupBy(found, getModelGroup)]
    .map(([title, list]) => ({ title, models: list }))
    .sort((a, b) => getRank(a.title) - getRank(b.title))
}

export const getModelName = (engine: EngineName, { id, name, free }: Model) =>
  `${name || id}${free ? ' (free)' : ''}${
    engine === 'claude' && /^[a-z]+$/.test(id) ? ' (always the newest)' : ''
  }`
