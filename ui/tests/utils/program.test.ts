import { ENGINES, SETTINGS } from '@tests/fakeProgram'
import type { Engine } from '@app-types/api'
import { getHost, toWebUrl } from '@utils/links'
import { getTimes, getWork } from '@utils/progress'
import { countGoodEnough, fitEffort, getEfforts, groupModels } from '@utils/settings'
import { formatCost, formatTokens } from '@utils/usage'
import { describe, expect, it } from 'vitest'

describe('links', () => {
  it('opens only web addresses', () => {
    expect(toWebUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(toWebUrl('javascript:alert(1)')).toBeNull()
    expect(toWebUrl('file:///etc/passwd')).toBeNull()
    expect(toWebUrl('not a link')).toBeNull()
    expect(toWebUrl(null)).toBeNull()
  })

  it('survives a missing address', () => {
    expect(getHost('https://apply.example.com/7')).toBe('apply.example.com')
    expect(getHost(undefined)).toBe('the employer’s site')
  })
})

describe('progress', () => {
  const progress = { text: 'Writing applications', done: 0, total: 4, pct: 30 }

  it('never invents a percentage', () => {
    expect(getWork({ running: false, writing: 0 })).toBeNull()
    expect(getWork({ running: false, writing: 2 })?.pct).toBeNull()
    expect(getWork({ running: true, writing: 0 })?.pct).toBeNull()
    expect(getWork({ running: true, writing: 0, progress })).toEqual({
      pct: 30,
      text: 'Writing applications, 0 of 4 done',
    })
  })

  it('tells the time left only after the first finished application', () => {
    const now = 1_000_000
    const times = { began: now - 300_000, at: now, since: now - 600_000 }

    expect(getTimes({ ...progress, ...times }, now)).toBe('running 10:00')
    expect(getTimes({ ...progress, ...times, done: 1 }, now)).toBe(
      'about 15 min left · running 10:00',
    )
    expect(getTimes({ ...progress, ...times, done: 1, text: 'Scoring' }, now)).toBe('running 10:00')
  })
})

describe('settings', () => {
  const engines = ENGINES as Engine[]

  it('counts the jobs that would be written', () => {
    const scored = [
      ...SETTINGS.scored,
      { profile: 'engineering', score: 50, own: 45, us: false },
      { profile: 'engineering', score: 99, own: null, us: true },
    ]

    expect(countGoodEnough({ ...SETTINGS, scored })).toBe(3)
    expect(countGoodEnough({ ...SETTINGS, scored, usRemote: false })).toBe(2)
  })

  it('offers only the efforts of the model, and any for a typed name', () => {
    expect(getEfforts(engines[0].models[0], 'high')).toEqual(['low', 'medium', 'high'])
    expect(getEfforts(engines[0].models[1], '')).toEqual([])
    expect(getEfforts(undefined, '')).toContain('xhigh')
  })

  it('changes an effort the new model does not have', () => {
    const choice = { engine: 'claude', model: 'opus', effort: 'max' } as const

    expect(fitEffort(engines, choice).effort).toBe('medium')
    expect(fitEffort(engines, { ...choice, model: 'haiku' }).effort).toBe('')
    expect(fitEffort(engines, { ...choice, model: 'typed-by-hand' }).effort).toBe('max')
  })

  it('groups models, your own computer first, and keeps the chosen one while filtering', () => {
    const models = [
      { id: 'cloud/big', provider: 'cloud', efforts: [] },
      { id: 'go/one', provider: 'opencode-go', efforts: [] },
      { id: 'ollama/small', provider: 'ollama', local: true, efforts: [] },
    ]

    expect(groupModels(models, '', '').map(({ title }) => title)).toEqual([
      'On your own computer: ollama',
      'OpenCode Go',
      'cloud',
    ])
    expect(groupModels(models, 'cloud/big', 'small').flatMap((group) => group.models)).toHaveLength(
      2,
    )
  })
})

it('shows what was not reported as unknown, not as zero', () => {
  expect(formatTokens(null)).toBe('?')
  expect(formatTokens(0)).toBe('0')
  expect(formatTokens(1500)).toBe('2k')
  expect(formatTokens(1_250_000)).toBe('1.3M')
  expect(formatCost(null, 4)).toBe('-')
  expect(formatCost(1, 4)).toBe('$1.00 (25%)')
})
