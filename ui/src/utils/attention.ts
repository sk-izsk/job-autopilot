/** Goes to the first thing on the page you still have to fill in. The header sticks, so it is centred. */
export const focusAttention = () => {
  const place = document.querySelector<HTMLElement>('[data-attention]')
  const field = place?.matches('textarea')
    ? place
    : place?.querySelector<HTMLElement>('input, select, textarea')

  field?.focus({ preventScroll: true })
  place?.scrollIntoView({ block: 'center' })
}
