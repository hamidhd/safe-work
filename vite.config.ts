import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

function resolveViteBase(raw?: string): string {
  const value = (raw ?? "/safe").trim();
  if (!value || value === "/") return "/";
  return `/${value.replace(/^\/+|\/+$/g, "")}/`;
}

// https://vitejs.dev/config/
export default defineConfig(() => ({
  base: resolveViteBase(process.env.BASE_PATH),
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT) || 3007,
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react-router-dom", "react-router"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom", "react-router", "recharts"],
  },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    modulePreload: {
      polyfill: true,
    },
  },
}));
