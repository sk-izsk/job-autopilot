import type { Question } from '@app-types/api'

const isSame = (one: string, other: string) => one.toLowerCase() === other.toLowerCase()

/** The option a saved value means. No match is empty, never the first option. */
export const matchOption = (options: string[], value: string) =>
  options.find((option) => isSame(option, value)) ?? ''

export const getPicked = (options: string[], value: string) =>
  options.filter((option) => value.split('\n').some((picked) => isSame(picked, option)))

/** What the form shows for a value, which is also exactly what is sent. */
export const toFieldValue = ({ type, options }: Question, value: string) => {
  if (type === 'checkbox') {
    return value === 'yes' ? 'yes' : ''
  }

  if (type === 'checkboxes') {
    return getPicked(options ?? [], value).join('\n')
  }

  return options?.length ? matchOption(options, value) : value
}

/** The previous answer, as this field can hold it. An option that does not exist here stays out. */
export const toSuggestion = ({ options, last }: Question) =>
  last ? (options?.length ? matchOption(options, last.answer) : last.answer) : ''

export const getFieldState = ({ required }: Question, value: string) =>
  value.trim() ? 'answered' : required ? 'required' : 'optional'

export const getHint = ({ type, required, why }: Question) => {
  const word = required ? 'Required' : 'Optional'
  const reason =
    why || (required ? (type === 'checkbox' ? 'only you can tick this' : 'needs your answer') : '')

  // Some reasons already start with the word.
  return /^(required|optional)\b/i.test(reason) ? reason : reason ? `${word}: ${reason}` : word
}

/** The star of a required question is drawn by the page, see Label. */
export const getLabel = ({ label }: Question) => label.replace(/\s*[*✱]+\s*$/, '')

/** The skill questions have a box each and are sent as one numbered text. */
export const toNumberedText = (answers: string[]) =>
  answers.map((answer, index) => `${index + 1}. ${answer.trim() || 'skip'}`).join('\n')
