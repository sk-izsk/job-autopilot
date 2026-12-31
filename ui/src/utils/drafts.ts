import type { Job, Question } from '@app-types/api'
import { readDraft, useDraftStore } from '@stores/draftStore'
import { toFieldValue } from '@utils/answers'

const getJobDrafts = (jobId: number) => `job ${jobId} `

export const getAnswerDraft = (jobId: number, { key }: Pick<Question, 'key'>) =>
  `${getJobDrafts(jobId)}answer ${key}`

export const getSkillDraft = (jobId: number, question = '') =>
  `${getJobDrafts(jobId)}skill ${question}`

export const getTextDraft = (jobId: number, name: 'jd' | 'link' | 'subject' | 'body') =>
  `${getJobDrafts(jobId)}${name}`

/** Every field of the form with what it shows now, the empty ones included. */
export const readAnswers = ({ id, questions }: Pick<Job, 'id' | 'questions'>) => {
  const { drafts } = useDraftStore.getState()

  return Object.fromEntries(
    questions.map((question) => [
      question.key,
      toFieldValue(question, readDraft(drafts, getAnswerDraft(id, question), question.value)),
    ]),
  )
}
