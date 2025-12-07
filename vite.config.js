import path from "node:path";
import { defineConfig } from "vite";
export default defineConfig({
    root: "examples/basic-city",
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
        outDir: path.resolve(__dirname, "dist/examples/basic-city"),
        emptyOutDir: true,
        sourcemap: true,
    },
});
//# sourceMappingURL=vite.config.js.map