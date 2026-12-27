
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: [
      'stopwatch-nibble-scenic.ngrok-free.dev',
      'kdg8kt23-5173.inc1.devtunnels.ms'
    ]
  }
})
