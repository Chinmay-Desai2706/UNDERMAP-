import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/db/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
    // database tests boot an in-memory PostgreSQL + PostGIS and load the full migrations + seed
    testTimeout: 60_000,
    hookTimeout: 300_000,
    fileParallelism: false,
    env: { UNDERMAP_DB: 'memory' },
  },
})
