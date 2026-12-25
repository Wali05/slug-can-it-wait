import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Relative base so dist/ works from any folder, GitHub Pages included.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
