import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Отдельный конфиг, чтобы тесты не зависели от dev-настроек vite.config.ts
// (HTTPS-сертификаты, прокси).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
