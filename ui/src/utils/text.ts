export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`

/** Text to search in: without accents or capitals. */
export const toPlain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

export const toWords = (text: string) => toPlain(text).split(/\s+/).filter(Boolean)

export const joinParts = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(' · ')
