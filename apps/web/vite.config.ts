import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so that the same build works in production and in every preview folder.
  base: './',
  plugins: [react()],
});
