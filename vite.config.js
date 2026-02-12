import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  base: '/pawpeel/',
  build: {
    outDir: 'docs'
  },
  plugins: [react()],
  server: {
    host: true,
    port: 3000,
  }
})
