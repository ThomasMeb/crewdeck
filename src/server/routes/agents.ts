import { Hono } from "hono";

export const agentRoutes = new Hono();

// POST /api/agents/spawn - Spawn an agent for a project
agentRoutes.post("/spawn", async (c) => {
  const body = await c.req.json();
  // TODO: orchestrator.spawnAgent()
  return c.json({ agentId: "todo", projectId: body.projectId }, 201);
});

// POST /api/agents/:id/task - Assign a task to an agent
agentRoutes.post("/:id/task", async (c) => {
  const agentId = c.req.param("id");
  const body = await c.req.json();
  // TODO: orchestrator.assignTask()
  return c.json({ agentId, task: body });
});

// POST /api/agents/:id/chat - Send a message to an agent
agentRoutes.post("/:id/chat", async (c) => {
  const agentId = c.req.param("id");
  const body = await c.req.json();
  // TODO: orchestrator.chat()
  return c.json({ agentId, message: body.message });
});

// POST /api/agents/:id/stop - Stop an agent
agentRoutes.post("/:id/stop", async (c) => {
  const agentId = c.req.param("id");
  // TODO: orchestrator.stopAgent()
  return c.json({ stopped: agentId });
});

// GET /api/agents - List all active agents
agentRoutes.get("/", async (c) => {
  // TODO: orchestrator.listAgents()
  return c.json([]);
});
