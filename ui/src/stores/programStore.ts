import { create } from 'zustand'

/** You pressed Finish and close, so a program that no longer answers is not a problem. */
export const useProgramStore = create<{ isClosed: boolean }>(() => ({ isClosed: false }))
