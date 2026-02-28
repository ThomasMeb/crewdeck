import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { projectRoutes } from "./routes/projects.js";
import { agentRoutes } from "./routes/agents.js";
import { taskRoutes } from "./routes/tasks.js";
import { ideaRoutes } from "./routes/ideas.js";
import { eventRoutes } from "./routes/events.js";
import { startTunnel } from "../core/tunnel.js";

interface ServerOptions {
  port: number;
  tunnel: boolean;
  open: boolean;
}

export async function startServer(options: ServerOptions) {
  const app = new Hono();

  // Middleware
  app.use("/*", cors());

  // API routes
  app.route("/api/projects", projectRoutes);
  app.route("/api/agents", agentRoutes);
  app.route("/api/tasks", taskRoutes);
  app.route("/api/ideas", ideaRoutes);
  app.route("/api/events", eventRoutes);

  // Health check
  app.get("/api/health", (c) => c.json({ status: "ok", version: "0.1.0" }));

  // Static frontend (Next.js export)
  app.use("/*", serveStatic({ root: "./out" }));

  // Start HTTP server
  const server = serve({ fetch: app.fetch, port: options.port }, (info) => {
    console.log(`  Server running at http://localhost:${info.port}`);
  });

  // Start tunnel if requested
  if (options.tunnel) {
    const url = await startTunnel(options.port);
    console.log(`  Tunnel active at ${url}`);
  }

  // Open browser
  if (options.open && !options.tunnel) {
    const { exec } = await import("node:child_process");
    exec(`xdg-open http://localhost:${options.port} 2>/dev/null || open http://localhost:${options.port}`);
  }

  return server;
}
