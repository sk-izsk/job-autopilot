import { api } from '@services/api'
import { create } from 'zustand'

interface ToastState {
  text: string
  /** The job it is about, to open from the message. */
  jobId?: number
  /** Every message also stays in the drawer, unless it only confirms a click or is kept already. */
  show: (text: string, keep?: boolean, jobId?: number) => void
}

let timer: ReturnType<typeof setTimeout>

export const useToastStore = create<ToastState>((set) => ({
  text: '',
  show: (text, keep = true, jobId) => {
    if (keep) {
      api.keepNotice(text, jobId).catch(() => undefined)
    }

    clearTimeout(timer)
    timer = setTimeout(() => set({ text: '' }), jobId === undefined ? 7000 : 15_000)
    set({ text, jobId })
  },
}))

export const showToast = (text: string, keep?: boolean, jobId?: number) =>
  useToastStore.getState().show(text, keep, jobId)
