import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react({ jsxRuntime: "classic" })],
  envPrefix: "REACT_APP_",
  server: { port: 3000, strictPort: true },
  build: { outDir: "build", assetsDir: "static" }
});
