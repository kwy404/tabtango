import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/unit-*.test.js', 'test/ext-*.test.js', 'test/site-*.test.js'],
    environment: 'node',
    setupFiles: ['test/setup.js'],
    testTimeout: 20000,
  },
});
