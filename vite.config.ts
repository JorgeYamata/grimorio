import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  // Rutas relativas: la app funciona igual en localhost, en una subcarpeta (p. ej. GitHub Pages) o instalada.
  base: "./",
  plugins: [
    react(),
    // Convierte Grimorio en una PWA: se puede instalar y funciona sin internet.
    VitePWA({
      registerType: "prompt", // cuando haya versión nueva, se pregunta antes de actualizar
      includeAssets: ["favicon.png", "favicon.ico", "apple-touch-icon.png"],
      manifest: {
        name: "Grimorio",
        short_name: "Grimorio",
        description: "Hojas de personaje de D&D 5e (reglas 2014 y 2024) que funcionan sin internet.",
        lang: "es",
        theme_color: "#120b19",
        background_color: "#120b19",
        display: "standalone",
        orientation: "any",
        start_url: "./",
        scope: "./",
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Todo lo que la app necesita se guarda en el dispositivo la primera vez que se abre.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff,woff2}"],
        // El catálogo de hechizos del SRD hace que el archivo principal pese más de 2 MB.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
