import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const fromWeb = (rel: string) =>
  new URL(rel, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@testing-library/jest-dom': fromWeb('./node_modules/@testing-library/jest-dom'),
      '@testing-library/react': fromWeb('./node_modules/@testing-library/react'),
      vitest: fromWeb('./node_modules/vitest')
    }
  },
  server: {
    port: 5173,
    fs: {
      allow: [path.resolve(__dirname, '../../..')]
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5080',
        changeOrigin: true
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: '../../tests/Web.Tests/setup.ts',
    include: ['../../tests/Web.Tests/**/*.test.{ts,tsx}']
  }
});
