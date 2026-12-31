import { readDraft, useDraftStore } from '@stores/draftStore'

export const useDraft = (name: string, base = '') => {
  const value = useDraftStore(({ drafts }) => readDraft(drafts, name, base))
  const setDraft = useDraftStore((state) => state.setDraft)

  return [value, (next: string) => setDraft(name, base, next)] as const
}
