import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^drawn-icons\/react$/, replacement: source('./src/react/index.ts') },
      { find: /^drawn-icons$/, replacement: source('./src/index.ts') },
    ],
  },
  test: { environment: 'jsdom', setupFiles: ['./tests/browser-stubs.ts'] },
});
