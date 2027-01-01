import {
  getFieldState,
  getHint,
  getLabel,
  toFieldValue,
  toNumberedText,
  toSuggestion,
} from '@utils/answers'
import { makeQuestion } from '@tests/fakeProgram'
import { describe, expect, it } from 'vitest'

describe('toFieldValue', () => {
  it('matches an option whatever its capitals', () => {
    const question = makeQuestion({ type: 'select', options: ['Yes', 'No'] })

    expect(toFieldValue(question, 'yes')).toBe('Yes')
  })

  it.each(['select', 'radio', 'buttons', 'combobox', 'hologram'])(
    'never picks the first option of a %s by itself',
    (type) => {
      expect(toFieldValue(makeQuestion({ type, options: ['Yes', 'No'] }), 'Maybe')).toBe('')
    },
  )

  it('sends a tick as yes or nothing', () => {
    const question = makeQuestion({ type: 'checkbox' })

    expect(toFieldValue(question, 'yes')).toBe('yes')
    expect(toFieldValue(question, 'true')).toBe('')
  })

  it('joins several choices with a line break, in the order of the form', () => {
    const question = makeQuestion({ type: 'checkboxes', options: ['Monday', 'Tuesday', 'Friday'] })

    expect(toFieldValue(question, 'friday\nMonday\nSunday')).toBe('Monday\nFriday')
  })

  it.each(['text', 'date', 'number', 'textarea', 'combobox', 'hologram'])(
    'keeps the words in a %s without options',
    (type) => {
      expect(toFieldValue(makeQuestion({ type, options: null }), 'Two weeks')).toBe('Two weeks')
    },
  )
})

describe('the signs of a question', () => {
  it('is red when required, blue when optional and neutral when answered', () => {
    expect(getFieldState(makeQuestion(), '  ')).toBe('required')
    expect(getFieldState(makeQuestion({ required: false }), '')).toBe('optional')
    expect(getFieldState(makeQuestion(), 'Alex')).toBe('answered')
  })

  it('says why, and does not say the word twice', () => {
    expect(getHint(makeQuestion({ why: 'not in your resume' }))).toBe(
      'Required: not in your resume',
    )
    expect(getHint(makeQuestion({ required: false }))).toBe('Optional')
    expect(getHint(makeQuestion({ required: false, why: 'Optional: skip it' }))).toBe(
      'Optional: skip it',
    )
    expect(getHint(makeQuestion({ type: 'checkbox' }))).toBe('Required: only you can tick this')
  })

  it('leaves out the star of the form, because the page draws its own', () => {
    expect(getLabel(makeQuestion({ label: 'Email' }))).toBe('Email')
    expect(getLabel(makeQuestion({ label: 'Email✱' }))).toBe('Email')
  })
})

it('only suggests a previous answer that this field can hold', () => {
  const last = { answer: 'no', from: 'Otter Maps' }

  expect(toSuggestion(makeQuestion({ options: ['Yes', 'No'], last }))).toBe('No')
  expect(toSuggestion(makeQuestion({ options: ['Ja', 'Nein'], last }))).toBe('')
  expect(toSuggestion(makeQuestion({ last }))).toBe('no')
})

it('sends the skill questions as one numbered text', () => {
  expect(toNumberedText(['Two years ', ''])).toBe('1. Two years\n2. skip')
})
