/// <reference types="vite/client" />

// The server writes the secret of this start into index.html.
interface Window {
  TOKEN: string
}
