import type { PropsWithChildren } from 'react'
import React from 'react'

/** Without this, one mistake while drawing leaves an empty page. */
export class ErrorBoundary extends React.Component<PropsWithChildren, { message: string }> {
  state = { message: '' }

  static getDerivedStateFromError(error: unknown) {
    return { message: String(error) }
  }

  render() {
    return this.state.message ? (
      <div role="alert">
        <h3>This page stopped working</h3>
        <p>Nothing was sent by this. Reload the page, or open the old page.</p>
        <pre>{this.state.message}</pre>
        <a href="/">Reload the page</a> <a href="/old">Open the old page</a>
      </div>
    ) : (
      this.props.children
    )
  }
}
