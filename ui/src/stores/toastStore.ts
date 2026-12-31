import { api } from '@services/api'
import { create } from 'zustand'

interface ToastState {
  text: string
  /** Every message also stays in the drawer, unless it only confirms a click or is kept already. */
  show: (text: string, keep?: boolean) => void
}

let timer: ReturnType<typeof setTimeout>

export const useToastStore = create<ToastState>((set) => ({
  text: '',
  show: (text, keep = true) => {
    if (keep) {
      api.keepNotice(text).catch(() => undefined)
    }

    clearTimeout(timer)
    timer = setTimeout(() => set({ text: '' }), 7000)
    set({ text })
  },
}))

export const showToast = (text: string, keep?: boolean) => useToastStore.getState().show(text, keep)
