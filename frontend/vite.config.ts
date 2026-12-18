import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react()],
  build: {
    rolldownOptions: {
      output: {
        // Stable vendor chunks: long-lived caching across app deploys
        // and smaller initial parse units. ECharts already splits
        // itself via the lazy chart import; keep it separate too.
        manualChunks(id: string) {
          if (
            id.includes("/antd/") ||
            id.includes("@ant-design/icons") ||
            id.includes("/dayjs/")
          ) {
            return "vendor-antd";
          }
          if (id.includes("echarts")) {
            return "vendor-echarts";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
