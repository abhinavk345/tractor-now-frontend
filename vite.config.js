
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "fs";

export default defineConfig({
  plugins: [react()],

  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,

    https: {
      key: fs.readFileSync("./192.168.1.6+1-key.pem"),
      cert: fs.readFileSync("./192.168.1.6+1.pem"),
    },

    proxy: {
      // Spring Boot REST API
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },

      // Equipment images and uploaded files
      "/uploads": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },

      // WebRTC STOMP signaling
      "/ws": {
        target: "http://localhost:8080",
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
