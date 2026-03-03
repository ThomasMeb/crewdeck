import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { projectRoutes } from "./routes/projects.js";
import { agentRoutes } from "./routes/agents.js";
import { taskRoutes } from "./routes/tasks.js";
import { ideaRoutes } from "./routes/ideas.js";
import { eventRoutes } from "./routes/events.js";
import { tunnelAuth } from "./middleware/tunnel-auth.js";
import { getDb } from "../db/index.js";
import { getOrchestrator } from "../core/index.js";
import { startTunnel, stopTunnel, generateTunnelToken } from "../core/tunnel.js";

interface ServerOptions {
  port: number;
  tunnel: boolean;
  open: boolean;
}

export async function startServer(options: ServerOptions) {
  // Allow spawning Claude Code agents even if we're inside a Claude Code session
  delete process.env.CLAUDECODE;

  // Initialize database on startup
  getDb();
  console.log("  Database initialized");

  // Initialize orchestrator
  const orchestrator = getOrchestrator();
  console.log("  Orchestrator ready");

  const app = new Hono();

  // Middleware
  app.use("*", tunnelAuth);
  app.use("/api/*", cors());

  // API routes
  app.route("/api/projects", projectRoutes);
  app.route("/api/agents", agentRoutes);
  app.route("/api/tasks", taskRoutes);
  app.route("/api/ideas", ideaRoutes);
  app.route("/api/events", eventRoutes);

  // Health check
  app.get("/api/health", (c) => c.json({ status: "ok", version: "0.1.0" }));

  // Resolve the static files directory relative to this module
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const outDir = join(__dirname, "..", "out");

  // Static frontend (Next.js export)
  // Serve exact file matches first (JS, CSS, images, etc.)
  app.use("/*", serveStatic({ root: outDir, rewriteRequestPath: (p) => p }));

  // HTML page routing: /project → project.html, /ideas → ideas.html, etc.
  app.get("*", async (c) => {
    const pathname = new URL(c.req.url).pathname;

    // Skip API routes
    if (pathname.startsWith("/api")) return c.notFound();

    // Try <pathname>.html first (e.g., /project → project.html)
    if (pathname !== "/") {
      const htmlPath = join(outDir, `${pathname}.html`);
      try {
        const html = await readFile(htmlPath, "utf-8");
        return c.html(html);
      } catch {
        // file doesn't exist, fall through
      }
    }

    // Fallback to index.html
    try {
      const html = await readFile(join(outDir, "index.html"), "utf-8");
      return c.html(html);
    } catch {
      return c.text("Frontend not built. Run: npm run build:web", 500);
    }
  });

  // Start HTTP server
  const server = serve({ fetch: app.fetch, port: options.port }, (info) => {
    console.log(`  Server running at http://localhost:${info.port}`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log("\n  Shutting down...");
    await orchestrator.shutdown();
    stopTunnel();
    server.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Start tunnel if requested
  if (options.tunnel) {
    const token = generateTunnelToken();
    try {
      const url = await startTunnel(options.port);
      const authUrl = `${url}?token=${token}`;
      console.log(`  Tunnel active at ${url}`);
      console.log(`  Access URL: ${authUrl}`);

      // Show QR code in terminal
      try {
        const qr = await import("qrcode-terminal");
        console.log();
        qr.default.generate(authUrl, { small: true }, (code: string) => {
          console.log(code);
        });
        console.log("  Scan the QR code above to access from your phone");
      } catch {
        // qrcode-terminal not available, just show the URL
      }
    } catch (err) {
      console.error(`  Failed to start tunnel: ${err instanceof Error ? err.message : err}`);
      console.error("  Dashboard is still accessible at http://localhost:" + options.port);
    }
  }

  // Open browser
  if (options.open && !options.tunnel) {
    const { exec } = await import("node:child_process");
    exec(`xdg-open http://localhost:${options.port} 2>/dev/null || open http://localhost:${options.port}`);
  }

  return server;
}
