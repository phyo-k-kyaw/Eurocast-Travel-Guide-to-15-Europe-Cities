import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * The browser calls `/api`; Vite forwards it to FastAPI during development.
 * This removes cross-origin problems and keeps the backend URL server-side.
 */
/** Extra hostnames (comma-separated) for tunnelled previews; never a wildcard. */
const allowedHosts = (process.env.VITE_ALLOWED_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET ?? "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
