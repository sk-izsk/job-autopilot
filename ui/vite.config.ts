import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const rootDir = import.meta.dirname
const folders = [
  'components',
  'hooks',
  'routes',
  'screens',
  'services',
  'stores',
  'styles',
  'utils',
]

// The program that answers /api: your own jobpilot, or the fake one from `bun run fake-server`.
const server = process.env.AUTOPILOT_URL ?? 'http://127.0.0.1:5680'

/** In development Vite serves the page, so it asks the program for the secret it would have added. */
const devToken = (): Plugin => ({
  name: 'dev-token',
  apply: 'serve',
  async transformIndexHtml(html) {
    const page = await fetch(server).then(
      (answer) => answer.text(),
      () => '',
    )

    return html.replace('__TOKEN__', /TOKEN = '(\w+)'/.exec(page)?.[1] ?? '')
  },
})

export default defineConfig({
  resolve: {
    alias: {
      '@app-types': path.resolve(rootDir, 'src/types'),
      '@tests': path.resolve(rootDir, 'tests'),
      ...Object.fromEntries(
        folders.map((name) => [`@${name}`, path.resolve(rootDir, 'src', name)]),
      ),
      '@': path.resolve(rootDir, 'src'),
    },
  },
  server: {
    open: process.env.PORTLESS_URL ?? true,
    // The program only answers its own address.
    proxy: { '/api': { target: server, changeOrigin: true } },
  },
  build: {
    // Older targets turn light-dark() into the setting of the Mac, and the switch would do nothing.
    cssTarget: ['chrome123', 'safari17.5', 'firefox120'],
  },
  plugins: [react(), vanillaExtractPlugin(), devToken()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
