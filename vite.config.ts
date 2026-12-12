import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { VitePWA, type VitePWAOptions } from "vite-plugin-pwa";

const pwa: Partial<VitePWAOptions> = {
  registerType: "prompt",
  includeManifestIcons: false, // Workbox already precaches every PNG below.
  manifest: {
    name: "Habits",
    short_name: "Habits",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0b1220",
    icons: [48, 72, 96, 128, 144, 152, 192, 256, 384, 512].map((size) => ({
      src: `icons/icon-${size}x${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  },
  workbox: {
    cleanupOutdatedCaches: true,
    globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff2}"],
    navigateFallback: "/index.html", // SPA fallback
    runtimeCaching: [
      {
        urlPattern: ({ request }) => request.destination === "image",
        handler: "CacheFirst",
        options: {
          cacheName: "images",
          expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
        },
      },
    ],
  },
};

// https://vite.dev/config/
export default defineConfig({
  build: { manifest: true },
  plugins: [react(), tailwindcss(), VitePWA(pwa)],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
