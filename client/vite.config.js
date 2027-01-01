import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api calls are forwarded to the Express server, so there are no CORS issues in dev
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": process.env.API_URL || "http://localhost:5000",
    },
  },
});
