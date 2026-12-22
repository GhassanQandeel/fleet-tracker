import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const ENV_DIR = "..";

export default defineConfig(({ mode }) => {
  const { PORT = "3000" } = loadEnv(mode, ENV_DIR, "PORT");

  return {
    plugins: [react()],
    envDir: ENV_DIR,
    // Only settings that start with this are visible to the page.
    envPrefix: "DASHBOARD_",
    server: {
      // The page always talks to its own address, as it will behind Nginx.
      proxy: { "/ws": { target: `http://localhost:${PORT}`, ws: true } },
    },
  };
});
