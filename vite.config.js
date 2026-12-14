import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Sovereign build: no old-platform vite plugin. Data and auth run on
// Brad's own Supabase project via src/api/sovereignClient.js.
export default defineConfig({
  logLevel: 'error',
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
});
