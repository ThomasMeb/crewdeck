import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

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
  }>();
  const db = getDb();

  // Check project exists
  const [project] = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, body.projectId));
  if (!project) return c.json({ error: "Project not found" }, 404);

  // Check no active agent on this project
  const existing = await db
    .select()
    .from(schema.agents)
    .where(eq(schema.agents.projectId, body.projectId));
  const active = existing.find((a) => a.status === "idle" || a.status === "busy");
  if (active) return c.json({ error: "An agent is already active on this project", agentId: active.id }, 409);

  const now = new Date();
  const id = `agent_${Date.now().toString(36)}`;

  const agent = {
    id,
    projectId: body.projectId,
    sessionId: null,
    status: "idle" as const,
    model: body.model ?? "claude-sonnet-4-6",
    spawnedAt: now,
    lastActiveAt: now,
  };

  await db.insert(schema.agents).values(agent);

  // TODO: actually spawn via orchestrator
  // const handle = await orchestrator.spawnAgent({
  //   projectId: body.projectId,
  //   projectName: project.name,
  //   repoPath: project.path,
  //   model: body.model,
  // });

  return c.json(agent, 201);
});

// POST /api/agents/:id/task - Assign a task to an agent
agentRoutes.post("/:id/task", async (c) => {
  const agentId = c.req.param("id");
  const body = await c.req.json<{ instruction: string }>();
  const db = getDb();

  const [agent] = await db.select().from(schema.agents).where(eq(schema.agents.id, agentId));
  if (!agent) return c.json({ error: "Agent not found" }, 404);

  // TODO: orchestrator.assignTask(agentId, body.instruction)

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

  const [agent] = await db.select().from(schema.agents).where(eq(schema.agents.id, agentId));
  if (!agent) return c.json({ error: "Agent not found" }, 404);

  // Persist user message
  const msgId = `msg_${Date.now().toString(36)}`;
  await db.insert(schema.messages).values({
    id: msgId,
    agentId,
    role: "user",
    content: body.message,
    createdAt: new Date(),
  });

  // TODO: orchestrator.chat(agentId, body.message)

  return c.json({ agentId, messageId: msgId });
});

// POST /api/agents/:id/stop - Stop an agent
agentRoutes.post("/:id/stop", async (c) => {
  const agentId = c.req.param("id");
  const db = getDb();

  // TODO: orchestrator.stopAgent(agentId)

  await db
    .update(schema.agents)
    .set({ status: "stopped", lastActiveAt: new Date() })
    .where(eq(schema.agents.id, agentId));

  return c.json({ stopped: agentId });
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
