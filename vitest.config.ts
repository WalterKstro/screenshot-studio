import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const FLOW = 'tests/flow/**/*.test.ts'

export default defineConfig({
  resolve: { alias: { '~~': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/**/*.test.ts'], exclude: [FLOW] } },
      // Necesita la app construida: `bun run test:flow` la construye antes
      { extends: true, test: { name: 'flow', include: [FLOW] } },
    ],
  },
})
