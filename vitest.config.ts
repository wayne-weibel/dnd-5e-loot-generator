import { defineConfig } from 'vitest/config'

/**
 * Vitest configuration for the service-layer unit suite.
 *
 * The include glob is deliberately narrow: Playwright specs also match Vitest's
 * default `*.spec.ts` pattern, so only test files under `tests/unit` are
 * collected. `globals` stays off, so every test imports its helpers from `vitest`.
 */
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})
