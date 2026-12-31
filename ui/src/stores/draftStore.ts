import { create } from 'zustand'

interface Draft {
  // What the program had when you started typing.
  base: string
  value: string
}

interface DraftState {
  drafts: Record<string, Draft>
  setDraft: (name: string, base: string, value: string) => void
  clearDrafts: (prefix: string) => void
}

/** What you typed and did not send yet. It outlives a refresh, a failed request and another page. */
export const useDraftStore = create<DraftState>((set) => ({
  drafts: {},
  setDraft: (name, base, value) =>
    set(({ drafts }) => ({ drafts: { ...drafts, [name]: { base, value } } })),
  clearDrafts: (prefix) =>
    set(({ drafts }) => ({
      drafts: Object.fromEntries(
        Object.entries(drafts).filter(([name]) => !name.startsWith(prefix)),
      ),
    })),
}))

/** A draft counts until the program itself has a newer value, for example your backup email. */
export const readDraft = (drafts: DraftState['drafts'], name: string, base: string) => {
  const draft = drafts[name]

  return draft?.base === base ? draft.value : base
}
