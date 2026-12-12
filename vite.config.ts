import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The browser calls /api, and the sign-in at /dev/auth, on the app's own origin; Vite
// forwards both to the API server. `pnpm dev` and `pnpm preview` start that server and set
// BASKET_API_URL (scripts/with-api.mjs).
const apiUrl = process.env.BASKET_API_URL ?? "http://127.0.0.1:8787";
const proxy = { "/api": apiUrl, "/dev/auth": apiUrl };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Vite's default host is "localhost", which on most machines binds only the IPv6 loopback and
  // refuses http://127.0.0.1. Binding IPv4 serves both addresses to browsers and curl.
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy },
});
