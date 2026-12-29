
// import react from '@vitejs/plugin-react'
// import { defineConfig } from 'vite'

// export default defineConfig({
//   plugins: [react()],
//   server: {
//     host: '0.0.0.0',
//     port: 5173,
//     strictPort: true,
//     allowedHosts: [
//       'stopwatch-nibble-scenic.ngrok-free.dev',
//       'kdg8kt23-5173.inc1.devtunnels.ms'
//     ]
//   }
// })


import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "fs";

export default defineConfig({
  plugins: [react()],

  server: {
    host: "0.0.0.0",
    port: 5173,

    https: {
      key: fs.readFileSync("./192.168.1.6+1-key.pem"),
      cert: fs.readFileSync("./192.168.1.6+1.pem"),
    },

    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },

      "/ws": {
        target: "http://localhost:8080",
        ws: true,
        changeOrigin: true,
      },
    },
  },
});