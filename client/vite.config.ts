import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      // SSE も含む全 /api リクエストをバックエンドコンテナに転送
      // ブラウザは localhost:5173 に接続するので CORS 不要
      "/api": {
        target: "http://backend:3000",
        changeOrigin: true,
      },
    },
  },
});
