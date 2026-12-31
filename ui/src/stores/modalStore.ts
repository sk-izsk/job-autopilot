import { create } from 'zustand'

export type ModalName = 'links' | 'sheet' | 'keys'

/** Only one window is open at a time. */
export const useModalStore = create<{ open: ModalName | null }>(() => ({ open: null }))

export const openModal = (open: ModalName) => useModalStore.setState({ open })
export const closeModal = () => useModalStore.setState({ open: null })
