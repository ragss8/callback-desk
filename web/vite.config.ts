import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode }) => {
  const api = loadEnv(mode, process.cwd(), 'API_').API_URL
  if (command === 'serve' && !api) throw new Error('Set API_URL in web/.env (see .env.example)')

  return {
    plugins: [react()],
    server: { proxy: { '/callbacks': api, '/agents': api } },
  }
})
