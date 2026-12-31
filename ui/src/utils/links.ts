/** Links come from the internet. Only web addresses may be opened. */
export const toWebUrl = (url: string | null | undefined) => {
  if (!url || !URL.canParse(url)) {
    return null
  }

  return /^https?:$/.test(new URL(url).protocol) ? url : null
}

export const getHost = (url: string | null | undefined) =>
  url && URL.canParse(url) ? new URL(url).hostname : 'the employer’s site'
