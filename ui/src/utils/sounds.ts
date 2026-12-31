import { useSoundStore } from '@stores/soundStore'

// Made here, so there is no file to load. Each note is [pitch in Hz, start, length in seconds].
const SOUNDS = {
  tap: { volume: 0.05, notes: [[1400, 0, 0.03]] },
  done: {
    volume: 0.08,
    notes: [
      [660, 0, 0.14],
      [990, 0.09, 0.28],
    ],
  },
  alert: {
    volume: 0.08,
    notes: [
      [784, 0, 0.16],
      [587, 0.14, 0.3],
    ],
  },
}

let context: AudioContext | undefined

export const playSound = (name: keyof typeof SOUNDS) => {
  // Before your first click a browser holds sounds back and would play them all at once later.
  if (!useSoundStore.getState().isOn || !navigator.userActivation?.hasBeenActive) {
    return
  }

  context ??= new AudioContext()
  void context.resume()

  const { volume, notes } = SOUNDS[name]

  for (const [pitch, start, length] of notes) {
    const from = context.currentTime + start
    const tone = context.createOscillator()
    const gain = context.createGain()

    tone.type = 'triangle'
    tone.frequency.value = pitch
    gain.gain.setValueAtTime(volume, from)
    gain.gain.exponentialRampToValueAtTime(0.0001, from + length)
    tone.connect(gain).connect(context.destination)
    tone.start(from)
    tone.stop(from + length)
  }
}
