import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL("./vercel/", import.meta.url)),
  publicDir: fileURLToPath(new URL("./public/", import.meta.url)),
  css: { postcss: root },
  build: {
    outDir: fileURLToPath(new URL("./dist-vercel/", import.meta.url)),
    emptyOutDir: true,
  },
  plugins: [react()],
});
