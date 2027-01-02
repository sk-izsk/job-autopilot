import App from '@/App'
import type { ScoredJob } from '@app-types/api'
import { useDraftStore } from '@stores/draftStore'
import { makeJob, makeQuestion, SETTINGS, startFakeProgram } from '@tests/fakeProgram'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { getToday } from '@utils/dates'
import { afterEach, describe, expect, it, vi } from 'vitest'

const open = (address = '') => {
  window.location.hash = address
  return render(<App />)
}

/** The page asks for news every 3 seconds. */
const waitForNews = () => act(() => vi.advanceTimersByTimeAsync(3100))
/** Keeps a button pressed for as long as it asks. */
const hold = async (name: string) => {
  fireEvent.pointerDown(screen.getByRole('button', { name }), { button: 0 })
  await act(() => vi.advanceTimersByTimeAsync(1000))
}
const useFastClock = () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('nothing is sent by accident', () => {
  it('sends once for a double click, with every field in it', async () => {
    const program = startFakeProgram([
      makeJob({
        questions: [
          makeQuestion({ value: 'Alex' }),
          makeQuestion({ key: 'phone', label: 'Phone', required: false }),
          makeQuestion({ key: 'ok', label: 'Agree', type: 'checkbox' }),
        ],
      }),
    ])
    let finish: (value?: unknown) => void = () => undefined
    program.answer('/api/jobs/7/approve', () => new Promise((done) => (finish = done)))
    open('#7')

    const button = await screen.findByRole('button', { name: 'Approve and submit' })
    // Both clicks come before React can draw anything.
    act(() => {
      button.click()
      button.click()
    })
    await waitFor(() => expect(button).toBeDisabled())
    finish()
    await waitFor(() => expect(button).toBeEnabled())

    expect(program.getPosts('/api/jobs/7/approve')).toEqual([
      { path: '/api/jobs/7/approve', body: { answers: { name: 'Alex', phone: '', ok: '' } } },
    ])
  })

  it('does not try again after a refusal or a lost connection', async () => {
    const user = useFastClock()
    const program = startFakeProgram([makeJob()])
    program.answer('/api/jobs/7/approve', () => {
      throw new Error('This job is not ready')
    })
    open('#7')

    await user.click(await screen.findByRole('button', { name: 'Approve and submit' }))
    expect(await screen.findByText('This job is not ready')).toBeVisible()
    await act(() => vi.advanceTimersByTimeAsync(30_000))

    expect(program.getPosts('/api/jobs/7/approve')).toHaveLength(1)
  })

  it('sends even when the browser believes it is offline, instead of later', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const program = startFakeProgram([makeJob()])
    open('#7')

    await userEvent.click(await screen.findByRole('button', { name: 'Approve and submit' }))

    expect(program.getPosts('/api/jobs/7/approve')).toHaveLength(1)
  })

  it('only opens an unconfirmed job again, filled in', async () => {
    startFakeProgram([makeJob({ status: 'unconfirmed' })])
    open('#7')

    expect(await screen.findByRole('button', { name: 'Open it filled in' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /submit|send/i })).toBeNull()
  })

  it('has a Stop sending button on every screen while sending is automatic', async () => {
    const program = startFakeProgram([makeJob()], { auto: true })

    for (const address of ['', '#7', '#all', '#scored', '#settings', '#usage']) {
      const page = open(address)

      expect(await screen.findByRole('button', { name: 'Stop sending' })).toBeVisible()
      page.unmount()
    }

    open('#settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Stop sending' }))
    expect(program.getPosts('/api/auto-off')).toHaveLength(1)
  })

  it('says that nothing is sent in practice mode', async () => {
    startFakeProgram([], { practice: true })
    open('#settings')

    expect(await screen.findByText(/PRACTICE: nothing is sent/)).toBeVisible()
  })
})

describe('Send all', () => {
  it('leaves a job with an agreement for you to tick', async () => {
    useFastClock()
    const program = startFakeProgram([
      makeJob({ id: 1, company: 'Plain', complete: true }),
      makeJob({ id: 2, company: 'Lawyers', complete: true, agreements: ['Arbitration → yes'] }),
    ])
    program.answer('/api/send-all', () => ({ sending: 1, failed: [] }))
    open('#all')

    const lawyers = await screen.findByRole('checkbox', { name: /Lawyers/ })
    expect(lawyers).not.toBeChecked()
    expect(screen.getByText('You would be agreeing to: Arbitration → yes')).toBeVisible()
    await hold('Hold to send 1 application')

    expect(program.getPosts('/api/send-all')).toEqual([
      { path: '/api/send-all', body: { ids: [1] } },
    ])
  })

  it('forgets your tick when the agreements change', async () => {
    const user = useFastClock()
    const job = makeJob({ complete: true, agreements: ['Arbitration → yes'] })
    const program = startFakeProgram([job])
    open('#all')

    await user.click(await screen.findByRole('checkbox', { name: /Otter/ }))
    expect(screen.getByRole('button', { name: 'Hold to send 1 application' })).toBeVisible()
    program.overview.jobs = [{ ...job, agreements: ['Something else → yes'] }]
    await waitForNews()

    expect(screen.getByRole('button', { name: 'Hold to send 0 applications' })).toBeVisible()
  })
})

describe('hold to confirm', () => {
  const openJob = async () => {
    const user = useFastClock()
    const program = startFakeProgram([makeJob()])
    open('#7')
    const button = await screen.findByRole('button', { name: 'Hold to save for later' })

    return { user, button, getSkips: () => program.getPosts('/api/jobs/7/later').length }
  }

  it('does nothing for a click or when you let go too early', async () => {
    const { user, button, getSkips } = await openJob()

    await user.pointer({ keys: '[MouseLeft]', target: button })
    fireEvent.pointerDown(button, { button: 0 })
    await act(() => vi.advanceTimersByTimeAsync(600))
    fireEvent.pointerUp(button)
    await act(() => vi.advanceTimersByTimeAsync(3000))

    expect(getSkips()).toBe(0)
  })

  it.each(['Enter', ' '])('works once by holding the key "%s"', async (key) => {
    const { button, getSkips } = await openJob()

    button.focus()
    fireEvent.keyDown(button, { key })
    await act(() => vi.advanceTimersByTimeAsync(600))
    expect(getSkips()).toBe(0)
    fireEvent.keyDown(button, { key, repeat: true })
    await act(() => vi.advanceTimersByTimeAsync(2000))

    expect(getSkips()).toBe(1)
  })

  it('asks a screen reader, which cannot hold, to press twice', async () => {
    const { button, getSkips } = await openJob()

    fireEvent.click(button, { detail: 0 })
    expect(await screen.findByText('Press it once more to confirm')).toBeVisible()
    expect(getSkips()).toBe(0)
    fireEvent.click(button, { detail: 0 })

    await waitFor(() => expect(getSkips()).toBe(1))
  })
})

describe('Send all, while you look at it', () => {
  it('does not tick a job that gets ready later', async () => {
    useFastClock()
    const first = makeJob({ complete: true })
    const program = startFakeProgram([first])
    program.answer('/api/send-all', () => ({ sending: 1, failed: [] }))
    open('#all')

    await screen.findByRole('checkbox', { name: /Otter/ })
    program.overview.jobs = [first, makeJob({ id: 8, company: 'Late Co', complete: true })]
    await waitForNews()
    expect(await screen.findByRole('checkbox', { name: /Late Co/ })).not.toBeChecked()
    await hold('Hold to send 1 application')

    expect(program.getPosts('/api/send-all')[0].body).toEqual({ ids: [7] })
  })
})

describe('sounds', () => {
  /** Counts the notes, because jsdom cannot play any. */
  const countNotes = () => {
    const start = vi.fn()
    const node = { connect: (next: object) => next }

    vi.stubGlobal(
      'AudioContext',
      class {
        currentTime = 0
        resume = () => Promise.resolve()
        createOscillator = () => ({ ...node, frequency: {}, start, stop: () => undefined })
        createGain = () => ({
          ...node,
          gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
        })
      },
    )
    vi.stubGlobal('navigator', {
      ...navigator,
      onLine: true,
      userActivation: { hasBeenActive: true },
    })

    return start
  }

  it('are off until you turn them on, and remember that', async () => {
    startFakeProgram([makeJob()])
    const start = countNotes()
    open()

    await userEvent.click(await screen.findByRole('button', { name: 'All days' }))
    expect(start).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sounds' }))
    expect(start).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'All days' }))
    expect(start).toHaveBeenCalledTimes(2)
    expect(localStorage.getItem('sound')).toBe('on')

    await userEvent.click(screen.getByRole('button', { name: 'Sounds' }))
    expect(start).toHaveBeenCalledTimes(2)
    expect(localStorage.getItem('sound')).toBe('off')
  })
})

describe('typing is never lost', () => {
  it('keeps the text, the field and the cursor while news comes in', async () => {
    const user = useFastClock()
    const job = makeJob({ questions: [makeQuestion()] })
    const program = startFakeProgram([job])
    open('#7')

    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: /Full name/ })
    await user.type(field, 'Alex')
    field.setSelectionRange(2, 2)
    program.overview.jobs = [{ ...job, message: 'Something changed' }, makeJob({ id: 8 })]
    await waitForNews()

    expect(await screen.findByText('Something changed')).toBeVisible()
    expect(screen.getByRole('textbox', { name: /Full name/ })).toBe(field)
    expect(field).toHaveValue('Alex')
    expect(field).toHaveFocus()
    expect(field.selectionStart).toBe(2)
  })

  it('keeps the text after a failed request and after a visit to another page', async () => {
    const program = startFakeProgram([makeJob({ questions: [makeQuestion()] })])
    program.answer('/api/jobs/7/approve', () => {
      throw new Error('Still needs an answer: Email')
    })
    open('#7')

    await userEvent.type(await screen.findByRole('textbox', { name: /Full name/ }), 'Alex')
    await userEvent.click(screen.getByRole('button', { name: 'Approve and submit' }))
    await userEvent.click(screen.getByRole('link', { name: 'Token use' }))
    await userEvent.click(screen.getByRole('link', { name: 'Home' }))
    await userEvent.click(await screen.findByRole('link', { name: /Frontend engineer/ }))

    expect(await screen.findByRole('textbox', { name: /Full name/ })).toHaveValue('Alex')
  })

  it('keeps the text when a document opens, which the old page did not', async () => {
    startFakeProgram([makeJob({ questions: [makeQuestion()] })])
    open('#7')

    await userEvent.type(await screen.findByRole('textbox', { name: /Full name/ }), 'Alex')
    await userEvent.click(screen.getByRole('button', { name: 'Open resume' }))

    expect(screen.getByRole('textbox', { name: /Full name/ })).toHaveValue('Alex')
  })

  it('shows a newer value from the program, such as your backup email', async () => {
    const user = useFastClock()
    const question = makeQuestion({ value: 'one@example.com' })
    const job = makeJob({ questions: [question] })
    const program = startFakeProgram([job])
    open('#7')

    await user.type(await screen.findByRole('textbox', { name: /Full name/ }), 'x')
    program.overview.jobs = [{ ...job, questions: [{ ...question, value: 'two@example.com' }] }]
    await waitForNews()

    expect(screen.getByRole('textbox', { name: /Full name/ })).toHaveValue('two@example.com')
  })
})

describe('a question', () => {
  it('suggests the last answer and waits for you', async () => {
    const last = { answer: 'no', from: 'Kiln & Clay' }
    startFakeProgram([
      makeJob({
        questions: [makeQuestion({ label: 'Visa?', type: 'select', options: ['Yes', 'No'], last })],
      }),
    ])
    open('#7')

    const field = await screen.findByRole('combobox', { name: /Visa/ })
    expect(field).toHaveValue('')
    expect(screen.getByText('Required: needs your answer')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Use this' }))

    expect(field).toHaveValue('No')
  })

  it('sends the skill answers numbered, then forgets them', async () => {
    const program = startFakeProgram([
      makeJob({ status: 'needs_you', gap_questions: ['GraphQL?', 'Rust?'] }),
    ])
    open('#7')

    await userEvent.type(await screen.findByRole('textbox', { name: 'GraphQL?' }), 'Two years')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))

    expect(program.getPosts('/api/jobs/7/answer')[0].body).toEqual({
      text: '1. Two years\n2. skip',
      remember: true,
      trapOk: false,
    })
    await waitFor(() => expect(useDraftStore.getState().drafts).toEqual({}))
  })

  it('shows text from the internet as text', async () => {
    startFakeProgram([
      makeJob({ message: '<img src=x onerror=alert(1)>', url: 'javascript:alert(1)' }),
    ])
    open('#7')

    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeVisible()
    expect(document.querySelector('img, a[href^="javascript"]')).toBeNull()
  })
})

describe('job links', () => {
  it('sends the raw text with Enter and leaves the bad ones in the box', async () => {
    const program = startFakeProgram()
    program.answer('/api/link', () => ({ added: 1, known: [], bad: ['nope'] }))
    open()

    await userEvent.click(await screen.findByRole('button', { name: 'Add job links' }))
    const box = screen.getByRole('textbox', { name: 'Job links' })
    expect(box).toHaveFocus()
    expect(box).toHaveAccessibleDescription(/a comma, a space or a new line/)
    fireEvent.change(box, { target: { value: 'https://a.com/1,2 nope' } })
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(program.posts).toHaveLength(0)
    fireEvent.keyDown(box, { key: 'Enter' })

    await waitFor(() => expect(box).toHaveValue('nope'))
    expect(program.getPosts('/api/link')).toEqual([
      { path: '/api/link', body: { urls: 'https://a.com/1,2 nope' } },
    ])
    expect(screen.getByText(/1 link saved\. .*Still in the box/)).toBeVisible()
  })
})

describe('running only your links', () => {
  it('shows the button once a link is added, and starts that run', async () => {
    const program = startFakeProgram()
    let links = 0
    program.answer('/api/settings', () => ({ ...SETTINGS, links }))
    program.answer('/api/link', () => {
      links = 1
      return { added: 1, known: [], bad: [] }
    })
    program.answer('/api/start', () => ({ notes: [] }))
    open()

    await screen.findByRole('button', { name: 'Find new jobs' })
    expect(screen.queryByRole('button', { name: /Run only my links/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Add job links' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Job links' }), {
      target: { value: 'https://a.com/1' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Add links' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Run only my links (1)' }))

    expect(program.getPosts('/api/start')).toEqual([
      { path: '/api/start', body: { run: 'links', again: false } },
    ])
  })
})

describe('scored jobs', () => {
  const scored = (part: Partial<ScoredJob>): ScoredJob => ({
    id: 1,
    day: getToday(),
    url: 'https://jobs.example.com/1',
    title: 'React engineer',
    company: 'Near Miss',
    score: 64,
    reason: 'Asks for Rust',
    quick: false,
    lowest: 65,
    mine: false,
    ...part,
  })

  it('shows a pasted link before it has a score, and can score it', async () => {
    const program = startFakeProgram()
    const url = 'https://jobs.example.com/new'
    program.answer('/api/scored', () => ({ jobs: [], waiting: [{ url, title: '', company: '' }] }))
    program.answer('/api/start', () => ({ notes: [] }))
    open('#scored')

    expect(await screen.findByRole('link', { name: url })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Added by you (1)' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Run only my links' }))
    expect(program.getPosts('/api/start')[0].body).toMatchObject({ run: 'links' })
  })

  it('shows why a job was left out, and writes only the ones you tick', async () => {
    const program = startFakeProgram()
    program.answer('/api/scored', () => ({
      jobs: [
        scored({ applied: { day: '2026-12-28', same: true } }),
        scored({
          id: 2,
          company: 'Quick Co',
          quick: true,
          mine: true,
          applied: { day: '2026-12-28', same: false },
        }),
        scored({ id: 3, company: 'Old Co', day: '2020-01-01' }),
      ],
    }))
    program.answer('/api/scored/1', () => ({ description: 'The whole posting' }))
    program.answer('/api/write', () => ({ writing: 1, failed: [] }))
    open('#scored')

    expect(await screen.findByText(/Below your lowest score \(65\)/)).toBeVisible()
    expect(screen.getByText(/Only a quick look/)).toBeVisible()
    expect(screen.queryByText(/Old Co/)).toBeNull()
    expect(screen.getAllByText('Added by you')).toHaveLength(1)
    expect(screen.getByText(/^You applied on .*Dec 28/)).toBeVisible()
    expect(screen.getByText(/^Applied for another job here on .*Dec 28/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Write/ })).toBeNull()

    const onlyMine = screen.getByRole('button', { name: 'Added by you (1)' })
    await userEvent.click(onlyMine)
    expect(screen.queryByText(/Near Miss/)).toBeNull()
    expect(screen.getByText(/Quick Co/)).toBeVisible()
    await userEvent.click(onlyMine)

    await userEvent.click(screen.getByText(/Near Miss/))
    expect(await screen.findByText('The whole posting')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'I already applied' }))
    expect(program.getPosts('/api/jobs/1/applied')).toHaveLength(1)

    await userEvent.click(screen.getByRole('checkbox', { name: 'React engineer at Near Miss' }))
    await userEvent.click(screen.getByRole('button', { name: 'Write 1 application' }))
    expect(program.getPosts('/api/write')).toEqual([{ path: '/api/write', body: { ids: [1] } }])
    expect(await screen.findByRole('button', { name: 'Find new jobs' })).toBeVisible()
  })
})

describe('dragging on the board', () => {
  const dataTransfer = { setData: () => undefined, setDragImage: () => undefined }
  const drag = (from: Element, to: Element) => {
    fireEvent.dragStart(from, { dataTransfer })
    fireEvent.dragOver(to, { dataTransfer })
    fireEvent.drop(to, { dataTransfer })
  }
  const getColumns = () =>
    screen
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-label'))
      .filter((name) => ['Needs you', 'Ready', 'On its way', 'Applied'].includes(name ?? ''))

  it('opens a dropped job at the first required answer that is missing, and changes nothing', async () => {
    const program = startFakeProgram([
      makeJob({
        questions: [
          makeQuestion({ value: 'Alex' }),
          makeQuestion({ key: 'nick', label: 'Nickname', required: false }),
          makeQuestion({ key: 'source', label: 'How did you hear about us?' }),
        ],
      }),
    ])
    open()

    const card = await screen.findByRole('link', { name: /Frontend engineer/ })
    drag(card, screen.getByRole('region', { name: 'Ready' }))
    expect(screen.queryByText('Answers for the form')).toBeNull()
    drag(card, screen.getByRole('region', { name: 'Applied' }))

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: /How did you hear/ })).toHaveFocus(),
    )
    expect(program.posts).toHaveLength(0)
  })

  it('skips, saves and moves back a job with only the drop', async () => {
    const program = startFakeProgram([
      makeJob(),
      makeJob({ id: 8, title: 'Old one', status: 'dismissed', canRestore: true }),
      makeJob({ id: 9, title: 'Busy one', status: 'submitting' }),
    ])
    open()
    const getColumn = (name: string) => screen.getByRole('region', { name })

    drag(await screen.findByRole('link', { name: /Frontend engineer/ }), getColumn('Skipped'))
    await waitFor(() => expect(program.getPosts('/api/jobs/7/skip')).toHaveLength(1))
    drag(screen.getByRole('link', { name: /Old one/ }), getColumn('Ready'))
    await waitFor(() => expect(program.getPosts('/api/jobs/8/restore')).toHaveLength(1))
    drag(screen.getByRole('link', { name: /Busy one/ }), getColumn('Skipped'))
    expect(await screen.findByText(/being written or sent right now/)).toBeVisible()
    expect(program.getPosts('/api/jobs/9/skip')).toHaveLength(0)
  })

  it('goes to the missing answer when the program refuses to send', async () => {
    const program = startFakeProgram([makeJob({ questions: [makeQuestion({ label: 'Salary' })] })])
    program.answer('/api/jobs/7/approve', () => {
      throw new Error('Still needs an answer: Salary')
    })
    open('#7')

    await userEvent.click(await screen.findByRole('button', { name: 'Approve and submit' }))
    expect(await screen.findByText('Still needs an answer: Salary')).toBeVisible()
    expect(screen.getByRole('textbox', { name: /Salary/ })).toHaveFocus()
  })

  it('moves a column with the mouse or the arrow keys, and remembers it', async () => {
    startFakeProgram([makeJob()])
    open()

    const heading = await screen.findByRole('heading', { name: /^Applied/ })
    drag(heading, screen.getByRole('region', { name: 'Needs you' }))
    expect(getColumns()).toEqual(['Applied', 'Needs you', 'Ready', 'On its way'])

    const grip = screen.getByRole('button', { name: /^Move Applied/ })
    grip.focus()
    await userEvent.keyboard('{ArrowLeft}{ArrowRight}')
    expect(getColumns()).toEqual(['Needs you', 'Applied', 'Ready', 'On its way'])
    expect(grip).toHaveFocus()
    expect(JSON.parse(localStorage.getItem('columns') ?? '')).toEqual([
      ...getColumns(),
      'Saved for later',
      'Skipped',
    ])
  })
})

describe('jobs that leave the normal path', () => {
  it('always shows the Saved for later and Skipped columns, and does not count their jobs', async () => {
    const program = startFakeProgram([makeJob()])
    open()
    await screen.findByRole('region', { name: 'Ready' })
    expect(screen.getByRole('region', { name: 'Saved for later' })).toHaveTextContent(
      'Nothing saved',
    )
    expect(screen.getByRole('region', { name: 'Skipped' })).toHaveTextContent('Nothing skipped')
    cleanup()

    program.overview.jobs = [makeJob(), makeJob({ id: 8, title: 'Old one', status: 'dismissed' })]
    open()
    const column = await screen.findByRole('region', { name: 'Saved for later' })
    expect(within(column).getByRole('link', { name: /Old one/ })).toBeVisible()
    expect(screen.getByText('0 of 1 applied')).toBeVisible()
  })

  it('goes back to the board after saving for later', async () => {
    useFastClock()
    const program = startFakeProgram([makeJob()])
    program.answer('/api/jobs/7/later', () => {
      program.overview.jobs = [makeJob({ status: 'dismissed' })]
    })
    open('#7')
    await screen.findByRole('button', { name: 'Hold to save for later' })
    await hold('Hold to save for later')

    const column = await screen.findByRole('region', { name: 'Saved for later' })
    expect(await within(column).findByRole('link', { name: /Frontend engineer/ })).toBeVisible()
  })

  it('deletes a job from its card, only when held', async () => {
    useFastClock()
    const program = startFakeProgram([makeJob(), makeJob({ id: 8, status: 'submitting' })])
    program.answer('/api/jobs/7/delete', () => {
      program.overview.jobs = []
    })
    open()
    // The one being sent has no such button.
    const button = await screen.findByRole('button', { name: 'Hold to delete Frontend engineer' })
    fireEvent.pointerDown(button, { button: 0 })
    fireEvent.pointerUp(button)
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(program.getPosts('/api/jobs/7/delete')).toHaveLength(0)
    await hold('Hold to delete Frontend engineer')
    expect(program.getPosts('/api/jobs/7/delete')).toHaveLength(1)
    expect(await screen.findByText('Deleted: Frontend engineer')).toBeVisible()
  })

  it('leads to the other job when a link already belongs to it', async () => {
    const program = startFakeProgram([
      makeJob({ status: 'manual', canSubmit: false }),
      makeJob({ id: 8, title: 'Other job', status: 'skipped' }),
    ])
    vi.mocked(fetch).mockImplementation(
      (
        (original) => async (path: string, options: RequestInit) =>
          path === '/api/jobs/7/link'
            ? Response.json({ error: 'That link belongs to Other job', jobId: 8 }, { status: 400 })
            : original(path, options)
      )(
        vi.mocked(fetch).getMockImplementation() as (
          path: string,
          options: RequestInit,
        ) => Promise<Response>,
      ) as typeof fetch,
    )
    open('#7')
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Link to the application page' }),
      'https://x.com/1',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Fill this form for me' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Open that job' }))
    expect(await screen.findByRole('heading', { name: 'Other job' })).toBeVisible()
    expect(program.overview.jobs).toHaveLength(2)
  })

  it('keeps skipped jobs in a column of their own', async () => {
    useFastClock()
    const program = startFakeProgram([makeJob()])
    program.answer('/api/jobs/7/skip', () => {
      program.overview.jobs = [makeJob({ status: 'skipped' })]
    })
    open('#7')
    await screen.findByRole('button', { name: 'Hold to skip' })
    await hold('Hold to skip')

    const column = await screen.findByRole('region', { name: 'Skipped' })
    expect(await within(column).findByRole('link', { name: /Frontend engineer/ })).toBeVisible()
  })

  it('moves a saved job back only when the program knows where it was', async () => {
    const program = startFakeProgram([makeJob({ status: 'dismissed', canRestore: true })])
    program.answer('/api/jobs/7/restore', () => {
      program.overview.jobs = [makeJob()]
    })
    open('#7')

    await userEvent.click(await screen.findByRole('button', { name: 'Move back' }))
    expect(await screen.findByRole('button', { name: 'Approve and submit' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Move back' })).toBeNull()
  })

  it('offers the written email when the employer takes no form', async () => {
    startFakeProgram([
      makeJob({
        canSubmit: false,
        email_to: 'work@example.com',
        email_subject: 'Work',
        email_body: 'Hi',
      }),
    ])
    open('#7')

    expect(await screen.findByRole('region', { name: 'Apply by email' })).toHaveTextContent(
      'work@example.com',
    )
    expect(screen.getByRole('button', { name: 'Send email with resume' })).toBeVisible()
  })

  it('does not offer to fill a form on a site that blocks the program', async () => {
    startFakeProgram([makeJob({ canSubmit: false, refused: true })])
    open('#7')

    expect(await screen.findByText(/This site blocks programs/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open the application page' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Fill this form for me' })).toBeNull()
  })

  it('lets you copy the answers after a site refused the window', async () => {
    startFakeProgram([
      makeJob({
        status: 'your_turn',
        message: 'The site refused this window, so it did not take your application.',
        questions: [makeQuestion({ value: 'Alex' })],
      }),
    ])
    open('#7')

    expect(await screen.findByRole('button', { name: 'Copy Full name' })).toBeVisible()
    expect(screen.getByRole('link', { name: /Open the form in your own browser/ })).toBeVisible()
  })
})

describe('the applied jobs', () => {
  const getCompanies = () => screen.getAllByRole('rowheader').map(({ textContent }) => textContent)
  const jobs = [
    makeJob({
      id: 1,
      company: 'Older Co',
      status: 'submitted',
      day: '2026-11-01',
      appliedOn: '2026-11-02T17:00:00.000Z',
      foundOn: '2026-11-01',
      score: 90,
      outcome: 'Interview',
      files: [],
      pages: 1,
    }),
    makeJob({
      id: 2,
      company: 'Newer Co',
      status: 'unconfirmed',
      appliedOn: '2026-12-20T17:00:00.000Z',
      foundOn: '2026-12-19',
      score: 70,
    }),
    makeJob({
      id: 3,
      company: 'By Hand Co',
      status: 'submitted',
      appliedOn: '2026-12-10T17:00:00.000Z',
      score: null,
      files: [],
    }),
    makeJob({ id: 4, company: 'Never Sent Co' }),
  ]

  it('has every day, also a job that left the Applied column or lost its documents', async () => {
    const program = startFakeProgram(jobs, { keepFilesDays: 30 })
    open('#applied')

    const newer = within(await screen.findByRole('row', { name: /Newer Co/ }))
    expect(getCompanies()).toEqual(['Newer Co', 'By Hand Co', 'Older Co'])
    expect(newer.getByText('Now under: Check if it went through')).toBeVisible()
    expect(newer.getByTitle('2026-12-19')).toBeVisible()
    expect(newer.getByTitle('2026-12-27')).toBeVisible()
    await userEvent.click(newer.getByRole('button', { name: /^CV/ }))
    expect(program.getPosts('/api/jobs/2/show')[0].body).toEqual({ file: 'resume.pdf' })

    const older = within(screen.getByRole('row', { name: /Older Co/ }))
    expect(older.getByText('Deleted after 30 days')).toBeVisible()
    expect(older.queryByTitle('2026-11-09')).toBeNull()
    expect(
      within(screen.getByRole('row', { name: /By Hand Co/ })).getByText('None written'),
    ).toBeVisible()
  })

  it('shows the jobs you applied to on one day, and a search looks through every day', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-28T17:00:00Z') })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    startFakeProgram(jobs)
    open('#applied')

    await user.click(await screen.findByRole('button', { name: 'Pick a day' }))
    // jsdom does not open a popover by itself.
    const dialog = screen.getByLabelText('Show jobs applied to on')
    fireEvent(dialog, Object.assign(new Event('toggle'), { newState: 'open' }))
    await user.click(await within(dialog).findByLabelText(/December 10, 1 job$/))
    expect(getCompanies()).toEqual(['By Hand Co'])

    await user.type(screen.getByRole('searchbox'), 'older')
    expect(getCompanies()).toEqual(['Older Co'])
    await user.clear(screen.getByRole('searchbox'))

    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByText('You did not apply to a job on this day.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'All days' }))
    expect(getCompanies()).toHaveLength(3)
  })

  it('filters by status, score and source together, and clears them', async () => {
    startFakeProgram([
      ...jobs,
      makeJob({
        id: 5,
        company: 'Linked Co',
        status: 'submitted',
        appliedOn: '2026-12-05T17:00:00.000Z',
        score: 90,
        source: 'linkedin',
      }),
    ])
    open('#applied')

    const score = await screen.findByRole('combobox', { name: 'Filter by score' })
    await userEvent.selectOptions(score, '90 and up')
    expect(getCompanies()).toEqual(['Linked Co', 'Older Co'])
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Filter by status' }),
      'Interview',
    )
    expect(getCompanies()).toEqual(['Older Co'])
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Filter by source' }),
      'linkedin',
    )
    expect(screen.getByText('No job matches.')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(getCompanies()).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    // A job without a score is in no range.
    await userEvent.selectOptions(score, 'Below 60')
    expect(screen.getByText('No job matches.')).toBeVisible()
  })

  it('searches, sorts with empty cells last, and changes a status', async () => {
    const program = startFakeProgram(jobs)
    open('#applied')

    const score = await screen.findByRole('button', { name: 'Score' })
    await userEvent.click(score)
    expect(getCompanies()).toEqual(['Newer Co', 'Older Co', 'By Hand Co'])
    await userEvent.click(score)
    expect(getCompanies()).toEqual(['Older Co', 'Newer Co', 'By Hand Co'])
    expect(screen.getByRole('columnheader', { name: 'Score' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )

    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Newer Co/ }), 'Rejected')
    expect(program.getPosts('/api/jobs/2/outcome')[0].body).toEqual({ value: 'Rejected' })

    const search = screen.getByRole('searchbox')
    await userEvent.type(search, 'older interview')
    expect(getCompanies()).toEqual(['Older Co'])
    await userEvent.type(search, ' nothing')
    expect(screen.getByText('No job matches.')).toBeVisible()
    await userEvent.clear(search)
  })
})

describe('shortcuts', () => {
  it('open the links, but not while you type or with a window open', async () => {
    startFakeProgram([makeJob({ questions: [makeQuestion()] })])
    open('#7')

    await userEvent.type(await screen.findByRole('textbox', { name: /Full name/ }), 'l?')
    expect(screen.queryByRole('dialog', { name: 'Add job links' })).toBeNull()
    fireEvent.keyDown(document.body, { key: 'l', metaKey: true })
    expect(screen.queryByRole('dialog', { name: 'Add job links' })).toBeNull()
    fireEvent.keyDown(document.body, { key: 'l' })
    expect(screen.getByRole('dialog', { name: 'Add job links' })).toBeVisible()
    fireEvent.keyDown(document.body, { key: '?' })
    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull()
  })

  it('goes from any page to the search', async () => {
    startFakeProgram([makeJob()])
    open('#7')
    await screen.findByRole('heading', { name: 'Frontend engineer' })

    fireEvent.keyDown(document.body, { key: '/' })

    expect(screen.getByRole('searchbox')).toHaveFocus()
  })
})

it('switches between light and dark, and follows the Mac again when you go back', async () => {
  startFakeProgram()
  open()

  await userEvent.click(await screen.findByRole('button', { name: 'Switch to dark mode' }))
  expect(document.documentElement.style.colorScheme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')
  fireEvent.keyDown(document.body, { key: 't' })
  expect(document.documentElement.style.colorScheme).toBe('')
  expect(localStorage.getItem('theme')).toBe('')
})

describe('addresses', () => {
  it.each([
    ['#7', 'Frontend engineer'],
    ['#/7', 'Frontend engineer'],
    ['#all', 'Send all complete applications'],
    ['#settings', 'Settings'],
    ['#usage', 'Token use'],
    ['', '1 application is ready to review'],
    ['#999', '1 application is ready to review'],
  ])('opens "%s"', async (address, title) => {
    startFakeProgram([makeJob()])
    open(address)

    expect(await screen.findByRole('heading', { level: 2, name: title })).toBeVisible()
  })
})

describe('Settings', () => {
  const openSettings = async () => {
    open('#settings')
    return screen.findByRole('spinbutton', { name: 'Lowest score' })
  }

  it('saves any number you type, not only the shortcuts', async () => {
    const program = startFakeProgram()
    const score = await openSettings()

    await userEvent.clear(score)
    await userEvent.type(score, '73')
    expect(program.getPosts('/api/settings')).toHaveLength(0)
    await userEvent.tab()

    await waitFor(() =>
      expect(program.getPosts('/api/settings')[0]?.body).toEqual({ minScore: 73 }),
    )
    expect(await screen.findByText('Saved')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: '70' }))
    expect(program.getPosts('/api/settings').at(-1)?.body).toEqual({ minScore: 70 })
  })

  it('keeps Not saved visible until that value is right', async () => {
    const program = startFakeProgram()
    const score = await openSettings()
    program.answer('/api/settings', (body) => {
      if (Number(body.minScore) > 100) {
        throw new Error('The lowest score is a number from 0 to 100')
      }
      return { ...SETTINGS, ...body }
    })

    await userEvent.clear(score)
    await userEvent.type(score, '500{Tab}')
    expect(await screen.findByText(/^Not saved: The lowest score/)).toBeVisible()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Tech support' }))
    await waitFor(() => expect(program.getPosts('/api/settings')).toHaveLength(2))
    expect(screen.getByText(/^Not saved/)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: '70' }))

    expect(await screen.findByText('Saved')).toBeVisible()
  })

  it('takes an exact model name and keeps it chosen', async () => {
    const program = startFakeProgram()
    await openSettings()

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Your AI: Model' }),
      'Another model...',
    )
    const name = screen.getByRole('textbox', { name: 'Your AI: exact model name' })
    await userEvent.clear(name)
    await userEvent.type(name, 'opus-next{Enter}')

    expect(program.getPosts('/api/settings').at(-1)?.body).toEqual({
      simple: { engine: 'claude', model: 'opus-next', effort: 'high' },
    })
    expect(screen.getByRole('combobox', { name: 'Your AI: Model' })).toHaveValue('opus-next')
  })

  it('shows an AI that is not installed without letting you choose it', async () => {
    startFakeProgram()
    await openSettings()

    expect(screen.getByRole('option', { name: 'Gemini (not installed)' })).toBeDisabled()
  })

  it('keeps the choices per step when you turn them off and on', async () => {
    startFakeProgram()
    await openSettings()
    const advanced = screen.getByRole('checkbox', { name: /Use a different AI for each step/ })
    const getModel = () => screen.getByRole('combobox', { name: 'Full scoring: Model' })

    await userEvent.click(advanced)
    expect(getModel()).toHaveValue('typed-by-hand')
    await userEvent.click(advanced)
    expect(screen.queryByRole('combobox', { name: 'Full scoring: Model' })).toBeNull()
    await userEvent.click(advanced)
    expect(getModel()).toHaveValue('typed-by-hand')
  })

  it('does not wait for the Apify credit', async () => {
    const program = startFakeProgram()
    program.answer('/api/apify', () => new Promise(() => undefined))

    expect(await openSettings()).toBeVisible()
    expect(screen.getByText('Checking your credit...')).toBeVisible()
  })
})

describe('the program', () => {
  it('keeps the rest of the page when one screen fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const program = startFakeProgram([makeJob()], { auto: true })
    program.answer('/api/usage?days=1', () => ({}))
    open('#usage')

    expect(await screen.findByText('This page stopped working')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Stop sending' })).toBeVisible()
    await userEvent.click(screen.getByRole('link', { name: 'Home' }))
    expect(await screen.findByRole('button', { name: 'Find new jobs' })).toBeVisible()
  })

  it('asks before closing while something is being sent', async () => {
    const program = startFakeProgram()
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    program.answer('/api/finish', ({ force }) => {
      if (!force) {
        throw Object.assign(new Error('2 application(s) still being sent'), { code: 409 })
      }
    })
    open()

    const finish = await screen.findByRole('button', { name: 'Finish and close' })
    await userEvent.click(finish)
    expect(program.getPosts('/api/finish').map(({ body }) => body)).toEqual([{}])
    confirm.mockReturnValue(true)
    await userEvent.click(finish)

    expect(program.getPosts('/api/finish').at(-1)?.body).toEqual({ force: true })
    expect(await screen.findByText('Closed. You can close this tab.')).toBeVisible()
  })

  it('says what to do when it is gone, and picks up again when it is back', async () => {
    useFastClock()
    const program = startFakeProgram([makeJob()])
    const working = globalThis.fetch
    open('#7')
    await screen.findByRole('heading', { name: 'Frontend engineer' })

    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await waitForNews()
    expect(await screen.findByText(/^Stopped. Run jobpilot in the terminal/)).toBeVisible()
    vi.stubGlobal('fetch', working)
    await waitForNews()

    expect(await screen.findByText(/^1 ready/)).toBeVisible()
    expect(program.posts).toHaveLength(0)
  })

  it('cancels a run only when you hold the button', async () => {
    useFastClock()
    const program = startFakeProgram([], { running: true })
    program.answer('/api/cancel', () => {
      program.overview.cancelling = true
    })
    open()

    const button = await screen.findByRole('button', { name: 'Hold to cancel' })
    fireEvent.pointerDown(button, { button: 0 })
    fireEvent.pointerUp(button)
    expect(program.getPosts('/api/cancel')).toHaveLength(0)
    await hold('Hold to cancel')
    expect(program.getPosts('/api/cancel')).toHaveLength(1)
    await waitForNews()
    expect(screen.queryByRole('button', { name: 'Hold to cancel' })).toBeNull()
  })

  it('offers to cancel writing outside a run', async () => {
    startFakeProgram([makeJob({ status: 'preparing' })])
    open()

    expect(await screen.findByRole('button', { name: 'Hold to cancel' })).toBeVisible()
  })

  it('does not offer a second run while one is going', async () => {
    startFakeProgram([], {
      running: true,
      progress: { text: 'Scoring', done: 0, total: 0, pct: 40 },
    })
    open()

    expect(await screen.findByRole('heading', { name: 'Working on it' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Find new jobs' })).toBeNull()
    expect(screen.getByRole('progressbar', { name: 'Scoring' })).toHaveAttribute(
      'aria-valuenow',
      '40',
    )
    expect(screen.getByText('40%')).toBeVisible()
  })

  it('sends the secret in a header and nowhere else', async () => {
    startFakeProgram([makeJob()])
    open()
    await screen.findByRole('link', { name: /Frontend engineer/ })

    for (const [path, options] of vi.mocked(fetch).mock.calls) {
      expect(String(path)).not.toContain('secret')
      expect(new Headers(options?.headers).get('x-token')).toBe('secret')
    }
    expect(JSON.stringify(localStorage)).not.toContain('secret')
  })
})

describe('the Google Sheet', () => {
  it('says to paste before the sheet opens, and only then copies', async () => {
    const program = startFakeProgram()
    program.answer('/api/sheet', () => ({ again: false }))
    open()

    await userEvent.click(await screen.findByRole('button', { name: 'Google Sheet' }))
    expect(await screen.findByText(/a new, empty sheet/)).toBeVisible()
    expect(program.posts).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Copy my list and open the sheet' }))

    expect(await screen.findByText(/click cell A1 and press/)).toBeVisible()
    expect(program.getPosts('/api/sheet')).toHaveLength(1)
  })
})
