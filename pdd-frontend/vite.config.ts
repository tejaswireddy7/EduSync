import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { execSync } from "node:child_process";
import path from "node:path";

function resolveBuildMetadata() {
  let gitSha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "";
  if (!gitSha) {
    try {
      gitSha = execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .trim();
    } catch {
      gitSha = "local";
    }
  }
  const builtAt = new Date().toISOString();
  const buildId = `${gitSha}-${Date.now()}`;
  return { version: buildId, gitSha, builtAt };
}

function edusyncVersionPlugin(meta: { version: string; gitSha: string; builtAt: string }): Plugin {
  const payload = JSON.stringify(meta, null, 2);
  return {
    name: "edusync-version-json",
    configureServer(server) {
      server.middlewares.use("/version.json", (_req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.end(payload);
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: payload,
      });
    },
  };
}

const buildMeta = resolveBuildMetadata();

// Standard client-only frontend Vite SPA configuration with separated Web Mocks
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(buildMeta.version),
  },
  plugins: [
    TanStackRouterVite(),
    react(),
    tsconfigPaths(),
    tailwindcss(),
    edusyncVersionPlugin(buildMeta),
  ],
  resolve: {
    alias: {
      "react-native": "react-native-web",
      "react-native-safe-area-context": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
      "react-native-svg": path.resolve(__dirname, "./src/lib/svg-mocks.tsx"),
      "expo-linear-gradient": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
      "@expo/vector-icons": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
      "expo-status-bar": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
      "react-native-webview": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
      "expo-document-picker": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
      "expo-file-system": path.resolve(__dirname, "./src/lib/web-mocks.tsx"),
    },
  },
  build: {
    outDir: "dist",
  },
});
