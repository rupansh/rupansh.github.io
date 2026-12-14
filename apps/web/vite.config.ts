import { resolve } from "node:path";
import { defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";

const rootDir = import.meta.dirname;

export default defineConfig({
  base: "/",
  assetsInclude: ["**/*.glb"],
  plugins: [solidPlugin()],
  css: {
    preprocessorOptions: {
      scss: {
        api: "modern-compiler",
      },
    },
  },
  build: {
    target: "es2023",
    cssCodeSplit: true,
    modulePreload: {
      polyfill: false,
    },
    reportCompressedSize: true,
    rollupOptions: {
      input: {
        index: resolve(rootDir, "index.html"),
        skills: resolve(rootDir, "skills/index.html"),
        projects: resolve(rootDir, "projects/index.html"),
        blog: resolve(rootDir, "blog/index.html"),
        contact: resolve(rootDir, "contact/index.html"),
        notFound: resolve(rootDir, "404.html"),
      },
      output: {
        manualChunks(id) {
          // Vite's dynamic-import helper is shared by every chunk that lazy-loads something. Left to Rollup
          // it lands inside the Babylon chunk, and every page importing the helper then downloads Babylon.
          if (id.includes("vite/preload-helper")) {
            return "vendor-solid";
          }
          if (id.includes("node_modules/@babylonjs")) {
            return "engine-babylon";
          }
          if (id.includes("node_modules/pixi.js")) {
            return "engine-pixi";
          }
          if (id.includes("node_modules/solid-js")) {
            return "vendor-solid";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/_hashnode/rss.xml": {
        target: "https://rupansh.hashnode.dev",
        changeOrigin: true,
        rewrite: () => "/rss.xml",
      },
    },
  },
});
