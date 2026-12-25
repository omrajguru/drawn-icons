import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const source = (path: string) => fileURLToPath(new URL(`../../src/${path}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^drawn-icons\/react$/, replacement: source('react/index.ts') },
      { find: /^drawn-icons$/, replacement: source('index.ts') },
    ],
  },
});
