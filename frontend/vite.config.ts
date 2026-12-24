import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const ENV_DIR = "..";

export default defineConfig(({ mode }) => {
  const port = loadEnv(mode, ENV_DIR, "PORT").PORT || "3000";

  return {
    plugins: [react()],
    envDir: ENV_DIR,
    // Only settings that start with this are visible to the page.
    envPrefix: "DASHBOARD_",
    server: {
      // The page always talks to its own address, as it will behind Nginx.
      proxy: { "/ws": { target: `http://localhost:${port}`, ws: true } },
    },
  };
});
