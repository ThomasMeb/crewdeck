import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";
import { getOrchestrator } from "../../core/index.js";

export const agentRoutes = new Hono();

// GET /api/agents - List all agents (optionally filtered by project)
agentRoutes.get("/", async (c) => {
  const projectId = c.req.query("projectId");
  const db = getDb();

  if (projectId) {
    const rows = await db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.projectId, projectId));
    return c.json(rows);
  }

  const rows = await db.select().from(schema.agents);
  return c.json(rows);
});

// POST /api/agents/spawn - Spawn an agent for a project
agentRoutes.post("/spawn", async (c) => {
  const body = await c.req.json<{
    projectId: string;
    model?: string;
    instruction?: string;
  }>();
  const db = getDb();
  const orchestrator = getOrchestrator();

  // Check project exists
  const [project] = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, body.projectId));
  if (!project) return c.json({ error: "Project not found" }, 404);

  // Check no active agent on this project (MVP: 1 agent per project)
  const existing = await db
    .select()
    .from(schema.agents)
    .where(eq(schema.agents.projectId, body.projectId));
  const active = existing.find((a) => a.status === "idle" || a.status === "busy");
  if (active) {
    return c.json({ error: "An agent is already active on this project", agentId: active.id }, 409);
  }

  // Spawn via orchestrator
  const handle = await orchestrator.spawnAgent({
    projectId: body.projectId,
    projectName: project.name,
    repoPath: project.path,
    model: body.model,
  });

  const now = new Date();

  // Persist in DB
  await db.insert(schema.agents).values({
    id: handle.id,
    projectId: body.projectId,
    sessionId: handle.sessionId || null,
    status: "idle",
    model: body.model ?? "claude-sonnet-4-6",
    spawnedAt: now,
    lastActiveAt: now,
  });

  // If an initial instruction was provided, send it
  if (body.instruction) {
    await orchestrator.assignTask(handle.id, body.instruction);
    await db
      .update(schema.agents)
      .set({ status: "busy", lastActiveAt: new Date() })
      .where(eq(schema.agents.id, handle.id));
  }

  // Update session ID once it's available (after first message)
  handle.on("event", async () => {
    if (handle.sessionId) {
      await db
        .update(schema.agents)
        .set({ sessionId: handle.sessionId, lastActiveAt: new Date() })
        .where(eq(schema.agents.id, handle.id));
    }
  });

  // Track status changes
  handle.on("event", async (event) => {
    const data = event.data as Record<string, unknown>;
    if (event.type === "status" && data.status) {
      await db
        .update(schema.agents)
        .set({ status: data.status as "idle" | "busy" | "stopped" | "error", lastActiveAt: new Date() })
        .where(eq(schema.agents.id, handle.id));
    }
  });

  handle.on("done", async () => {
    await db
      .update(schema.agents)
      .set({ status: "stopped", lastActiveAt: new Date() })
      .where(eq(schema.agents.id, handle.id));
  });

  return c.json({ id: handle.id, projectId: body.projectId, status: handle.status }, 201);
});

// POST /api/agents/:id/task - Assign a task to an agent
agentRoutes.post("/:id/task", async (c) => {
  const agentId = c.req.param("id");
  const body = await c.req.json<{ instruction: string }>();
  const orchestrator = getOrchestrator();

  try {
    await orchestrator.assignTask(agentId, body.instruction);
  } catch (err) {
    return c.json({ error: String(err) }, 404);
  }

  const db = getDb();
  await db
    .update(schema.agents)
    .set({ status: "busy", lastActiveAt: new Date() })
    .where(eq(schema.agents.id, agentId));

  return c.json({ agentId, status: "busy", instruction: body.instruction });
});

// POST /api/agents/:id/chat - Send a message to an agent
agentRoutes.post("/:id/chat", async (c) => {
  const agentId = c.req.param("id");
  const body = await c.req.json<{ message: string }>();
  const db = getDb();
  const orchestrator = getOrchestrator();

  // Persist user message
  const msgId = `msg_${Date.now().toString(36)}`;
  await db.insert(schema.messages).values({
    id: msgId,
    agentId,
    role: "user",
    content: body.message,
    createdAt: new Date(),
  });

  try {
    await orchestrator.chat(agentId, body.message);
  } catch (err) {
    return c.json({ error: String(err) }, 404);
  }

  return c.json({ agentId, messageId: msgId });
});

// POST /api/agents/:id/stop - Stop an agent
agentRoutes.post("/:id/stop", async (c) => {
  const agentId = c.req.param("id");
  const orchestrator = getOrchestrator();

  try {
    await orchestrator.stopAgent(agentId);
  } catch (err) {
    return c.json({ error: String(err) }, 404);
  }

  const db = getDb();
  await db
    .update(schema.agents)
    .set({ status: "stopped", lastActiveAt: new Date() })
    .where(eq(schema.agents.id, agentId));

  return c.json({ stopped: agentId });
});

// POST /api/agents/resume - Resume a previous session
agentRoutes.post("/resume", async (c) => {
  const body = await c.req.json<{
    projectId: string;
    sessionId: string;
    model?: string;
  }>();
  const db = getDb();
  const orchestrator = getOrchestrator();

  const [project] = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, body.projectId));
  if (!project) return c.json({ error: "Project not found" }, 404);

  const handle = await orchestrator.resumeAgent(body.sessionId, {
    projectId: body.projectId,
    projectName: project.name,
    repoPath: project.path,
    model: body.model,
  });

  const now = new Date();
  await db.insert(schema.agents).values({
    id: handle.id,
    projectId: body.projectId,
    sessionId: body.sessionId,
    status: "idle",
    model: body.model ?? "claude-sonnet-4-6",
    spawnedAt: now,
    lastActiveAt: now,
  });

  return c.json({ id: handle.id, projectId: body.projectId, sessionId: body.sessionId }, 201);
});

// GET /api/agents/sessions/:projectId - List past sessions for a project
agentRoutes.get("/sessions/:projectId", async (c) => {
  const projectId = c.req.param("projectId");
  const db = getDb();

  const [project] = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, projectId));
  if (!project) return c.json({ error: "Project not found" }, 404);

  const orchestrator = getOrchestrator();
  const sessions = await orchestrator.listSessions(project.path);
  return c.json(sessions);
});

// GET /api/agents/:id/messages - Get agent message history
agentRoutes.get("/:id/messages", async (c) => {
  const agentId = c.req.param("id");
  const db = getDb();

  const msgs = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.agentId, agentId))
    .orderBy(schema.messages.createdAt);

  return c.json(msgs);
});
