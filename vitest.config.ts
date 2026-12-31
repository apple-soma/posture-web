import { defineConfig } from 'vitest/config';

// アプリのテスト。scripts/ の設計書チェックは node --test で別に動かす（CI）。
export default defineConfig({
  test: {
    include: ['lib/**/*.test.ts', 'components/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
