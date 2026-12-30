import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      // The board, plus the public pages the app store links to.
      input: ["index.html", "privacidade/index.html", "excluir-conta/index.html"],
    },
  },
  server: {
    port: 5173,
  },
});
