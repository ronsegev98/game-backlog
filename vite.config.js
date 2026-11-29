import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'web',
  base: './', // relative paths, so it works under https://<user>.github.io/game-backlog/
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
});
