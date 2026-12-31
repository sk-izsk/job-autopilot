import '@testing-library/jest-dom/vitest'
import { useDraftStore } from '@stores/draftStore'
import { useListStore } from '@stores/listStore'
import { useProgramStore } from '@stores/programStore'
import { useToastStore } from '@stores/toastStore'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

beforeEach(() => {
  window.TOKEN = 'secret'
  window.location.hash = ''
  // jsdom has no layout and no popover.
  Element.prototype.scrollIntoView = () => undefined
  HTMLElement.prototype.hidePopover = () => undefined
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  useDraftStore.setState({ drafts: {} })
  useListStore.setState({ day: null, search: '', folded: [] })
  useProgramStore.setState({ isClosed: false })
  useToastStore.setState({ text: '' })
})
