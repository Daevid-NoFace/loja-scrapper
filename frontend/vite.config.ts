import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Dev: Vite on 5173 proxies /api -> uvicorn on 8000.
// Prod: `npm run build` emits the bundle into the FastAPI package's static/ dir.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "../src/loja_scrapper/web/static",
    emptyOutDir: true,
  },
});
