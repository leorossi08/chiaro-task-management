import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      // The board, plus the public pages the app store links to.
      input: ["index.html", "privacidade/index.html", "excluir-conta/index.html"],
      output: {
        // The editor's engine apart from the editor, so neither file passes Vite's size warning.
        // Both are only downloaded when a task is opened.
        manualChunks: (id) => (/node_modules\/prosemirror-/.test(id) ? "prosemirror" : undefined),
      },
    },
  },
  server: {
    port: 5173,
  },
});
