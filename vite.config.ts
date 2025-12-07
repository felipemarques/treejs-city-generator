import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: "examples",
  publicDir: false,
  resolve: {
    alias: {
      "@sdk": path.resolve(__dirname, "src"),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    outDir: path.resolve(__dirname, "dist/examples"),
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        index: path.resolve(__dirname, "examples/index.html"),
        basic: path.resolve(__dirname, "examples/basic-city/index.html"),
        compact: path.resolve(__dirname, "examples/compact-city/index.html"),
      },
    },
  },
});
