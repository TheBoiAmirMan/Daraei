import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { localDatabase } from "./server/plugin";
export default defineConfig({
  plugins: [react(), tailwindcss(), localDatabase()],
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
    watch: { ignored: ["**/src-tauri/target/**", "**/.dev/**"] },
  },
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  clearScreen: false,
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/")) {
            if (
              /recharts|d3-|victory|decimal|tiny-invariant|eventemitter/.test(
                id,
              )
            )
              return "charts";
            if (id.includes("/zod/")) return "validation";
            if (/react-dom|\/react\/|scheduler/.test(id)) return "react";
          }
          return undefined;
        },
      },
    },
  },
});
