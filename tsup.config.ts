import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/cli.ts"],
  format: ["esm"],
  target: "node22",
  outDir: "dist",
  clean: true,
  splitting: false,
  sourcemap: true,
  dts: false,
  noExternal: [],
  external: ["better-sqlite3", "cloudflared", "@anthropic-ai/claude-agent-sdk", "qrcode-terminal"],
  banner: {
    js: '#!/usr/bin/env node',
  },
});
