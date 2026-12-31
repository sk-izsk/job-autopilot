import { type RefObject, useEffect, useEffectEvent } from 'react'

/** Runs once you are done with a field. React's own onChange runs on every key. */
export const useCommit = (
  ref: RefObject<HTMLInputElement | null>,
  commit: (value: string) => void,
) => {
  const onCommit = useEffectEvent(commit)

  useEffect(() => {
    const field = ref.current
    const listen = () => onCommit(field?.value ?? '')

    field?.addEventListener('change', listen)

    return () => field?.removeEventListener('change', listen)
  }, [ref])
}
