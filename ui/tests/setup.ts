import '@testing-library/jest-dom/vitest'
import { useDraftStore } from '@stores/draftStore'
import { useListStore } from '@stores/listStore'
import { closeModal } from '@stores/modalStore'
import { useProgramStore } from '@stores/programStore'
import { useSoundStore } from '@stores/soundStore'
import { useToastStore } from '@stores/toastStore'
import { STAGES } from '@utils/jobs'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

beforeEach(() => {
  window.TOKEN = 'secret'
  window.location.hash = ''
  // jsdom has no layout, no popover and no window on top.
  Element.prototype.scrollIntoView = () => undefined
  HTMLElement.prototype.hidePopover = () => undefined
  HTMLDialogElement.prototype.showModal = function show() {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function close() {
    this.open = false
  }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  useDraftStore.setState({ drafts: {} })
  useListStore.setState({
    day: null,
    search: '',
    folded: [],
    columns: STAGES.map(({ title }) => title),
  })
  useProgramStore.setState({ isClosed: false })
  closeModal()
  useSoundStore.setState({ isOn: false })
  useToastStore.setState({ text: '' })
})
