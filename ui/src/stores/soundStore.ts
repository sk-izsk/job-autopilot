import { readStorage, writeStorage } from '@utils/storage'
import { create } from 'zustand'

const SOUND_KEY = 'sound'

interface SoundState {
  isOn: boolean
  toggle: () => void
}

/** Off until you turn it on, then remembered in this browser. */
export const useSoundStore = create<SoundState>((set) => ({
  isOn: readStorage(SOUND_KEY) === 'on',
  toggle: () =>
    set(({ isOn }) => {
      writeStorage(SOUND_KEY, isOn ? 'off' : 'on')
      return { isOn: !isOn }
    }),
}))
