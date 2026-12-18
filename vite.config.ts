import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// npm run build:page → Claude 페이지(아티팩트)용: 폰트를 CDN에서 불러와 파일 수를 줄인다
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  resolve:
    mode === 'artifact'
      ? { alias: [{ find: /^\.\/fonts-local$/, replacement: fileURLToPath(new URL('./src/core/fonts-cdn.ts', import.meta.url)) }] }
      : {},
  build: mode === 'artifact' ? { outDir: 'dist-page', assetsInlineLimit: 0 } : {},
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
}) as never);
