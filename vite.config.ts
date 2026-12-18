import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

// `npm run dev:https` serves over HTTPS with a self-signed certificate, so an iPhone on the same
// Wi-Fi can use the camera and motion sensors (both require a secure context).
export default defineConfig(({ mode }) => ({
  // Relative base so the build works from any sub-path (GitHub Pages, artifact hosting).
  base: "./",
  plugins: mode === "https" ? [basicSsl()] : [],
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
  test: { environment: "node" },
}));
