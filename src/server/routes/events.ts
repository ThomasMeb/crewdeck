import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { getOrchestrator } from "../../core/index.js";

export const eventRoutes = new Hono();

// GET /api/events - SSE stream for all agent events
eventRoutes.get("/", async (c) => {
  return streamSSE(c, async (stream) => {
    const orchestrator = getOrchestrator();

    await stream.writeSSE({
      event: "connected",
      data: JSON.stringify({ timestamp: Date.now() }),
    });

    // Forward all orchestrator events to SSE
    const onEvent = async (event: Record<string, unknown>) => {
      try {
        await stream.writeSSE({
          event: "agent:event",
          data: JSON.stringify(event),
        });
      } catch {
        // Client disconnected
      }
    };

    const onSpawned = async (data: Record<string, unknown>) => {
      try {
        await stream.writeSSE({
          event: "agent:spawned",
          data: JSON.stringify(data),
        });
      } catch {}
    };

    const onDone = async (data: Record<string, unknown>) => {
      try {
        await stream.writeSSE({
          event: "agent:done",
          data: JSON.stringify(data),
        });
      } catch {}
    };

    const onStopped = async (data: Record<string, unknown>) => {
      try {
        await stream.writeSSE({
          event: "agent:stopped",
          data: JSON.stringify(data),
        });
      } catch {}
    };

    const onError = async (data: Record<string, unknown>) => {
      try {
        await stream.writeSSE({
          event: "agent:error",
          data: JSON.stringify({
            agentId: data.agentId,
            error: data.error instanceof Error ? data.error.message : String(data.error),
          }),
        });
      } catch {}
    };

    orchestrator.on("agent:event", onEvent);
    orchestrator.on("agent:spawned", onSpawned);
    orchestrator.on("agent:done", onDone);
    orchestrator.on("agent:stopped", onStopped);
    orchestrator.on("agent:error", onError);

    // Heartbeat to keep connection alive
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

    // Keep the stream open until client disconnects
    await new Promise<void>((resolve) => {
      stream.onAbort(() => {
        clearInterval(heartbeat);
        orchestrator.off("agent:event", onEvent);
        orchestrator.off("agent:spawned", onSpawned);
        orchestrator.off("agent:done", onDone);
        orchestrator.off("agent:stopped", onStopped);
        orchestrator.off("agent:error", onError);
        resolve();
      });
    });
  });
});

// GET /api/events/:agentId - SSE stream for a specific agent
eventRoutes.get("/:agentId", async (c) => {
  const agentId = c.req.param("agentId");

  return streamSSE(c, async (stream) => {
    const orchestrator = getOrchestrator();

    await stream.writeSSE({
      event: "connected",
      data: JSON.stringify({ agentId, timestamp: Date.now() }),
    });

    // Forward only events for this specific agent
    const onEvent = async (event: Record<string, unknown>) => {
      if (event.agentId !== agentId) return;
      try {
        await stream.writeSSE({
          event: "agent:event",
          data: JSON.stringify(event),
        });
      } catch {}
    };

    const onDone = async (data: Record<string, unknown>) => {
      if (data.agentId !== agentId) return;
      try {
        await stream.writeSSE({
          event: "agent:done",
          data: JSON.stringify(data),
        });
      } catch {}
    };

    const onError = async (data: Record<string, unknown>) => {
      if (data.agentId !== agentId) return;
      try {
        await stream.writeSSE({
          event: "agent:error",
          data: JSON.stringify({
            agentId: data.agentId,
            error: data.error instanceof Error ? data.error.message : String(data.error),
          }),
        });
      } catch {}
    };

    orchestrator.on("agent:event", onEvent);
    orchestrator.on("agent:done", onDone);
    orchestrator.on("agent:error", onError);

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

    // Keep the stream open until client disconnects
    await new Promise<void>((resolve) => {
      stream.onAbort(() => {
        clearInterval(heartbeat);
        orchestrator.off("agent:event", onEvent);
        orchestrator.off("agent:done", onDone);
        orchestrator.off("agent:error", onError);
        resolve();
      });
    });
  });
});
