import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1' },
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', restoreMocks: true, maxWorkers: 1, testTimeout: 30000 },
});
