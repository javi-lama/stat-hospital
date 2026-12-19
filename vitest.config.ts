import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts'],
    // Same time zone as the hospital, so date tests cover the 19:00-23:59 shift.
    env: { TZ: 'America/Lima' },
  },
})
