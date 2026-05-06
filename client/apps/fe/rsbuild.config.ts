import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

const serverPort = process.env.SERVER_PORT ?? "3001";

export default defineConfig({
  plugins: [pluginReact()],
  source: {
    entry: {
      index: "./src/main.tsx"
    }
  },
  server: {
    proxy: {
      "/api": `http://localhost:${serverPort}`
    }
  },
  html: {
    title: "AI Demo - FE"
  }
});
