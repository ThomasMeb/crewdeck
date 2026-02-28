import { Hono } from "hono";
import { streamSSE } from "hono/streaming";

export const eventRoutes = new Hono();

// GET /api/events - SSE stream for real-time agent events
eventRoutes.get("/", async (c) => {
  return streamSSE(c, async (stream) => {
    // Send initial connection event
    await stream.writeSSE({
      event: "connected",
      data: JSON.stringify({ timestamp: Date.now() }),
    });

    // TODO: subscribe to orchestrator events and forward them
    // For now, keep connection alive with heartbeat
    const heartbeat = setInterval(async () => {
      try {
        await stream.writeSSE({
          event: "heartbeat",
          data: JSON.stringify({ timestamp: Date.now() }),
        });
      } catch {
        clearInterval(heartbeat);
      }
    }, 15_000);

    // Clean up on disconnect
    stream.onAbort(() => {
      clearInterval(heartbeat);
    });
  });
});

// GET /api/events/:agentId - SSE stream for a specific agent
eventRoutes.get("/:agentId", async (c) => {
  const agentId = c.req.param("agentId");

  return streamSSE(c, async (stream) => {
    await stream.writeSSE({
      event: "connected",
      data: JSON.stringify({ agentId, timestamp: Date.now() }),
    });

    // TODO: subscribe to specific agent events
    const heartbeat = setInterval(async () => {
      try {
        await stream.writeSSE({
          event: "heartbeat",
          data: JSON.stringify({ timestamp: Date.now() }),
        });
      } catch {
        clearInterval(heartbeat);
      }
    }, 15_000);

    stream.onAbort(() => {
      clearInterval(heartbeat);
    });
  });
});
