import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

export const ideaRoutes = new Hono();

// GET /api/ideas - List ideas (optionally filtered by project)
ideaRoutes.get("/", async (c) => {
  const projectId = c.req.query("projectId");
  const db = getDb();

  if (projectId) {
    const rows = await db
      .select()
      .from(schema.ideas)
      .where(eq(schema.ideas.projectId, projectId))
      .orderBy(schema.ideas.createdAt);
    return c.json(rows);
  }

  const rows = await db.select().from(schema.ideas).orderBy(schema.ideas.createdAt);
  return c.json(rows);
});

// POST /api/ideas - Capture an idea
ideaRoutes.post("/", async (c) => {
  const body = await c.req.json<{
    content: string;
    projectId?: string;
    tags?: string[];
  }>();
  const db = getDb();
  const id = `idea_${Date.now().toString(36)}`;

  const idea = {
    id,
    projectId: body.projectId ?? null,
    content: body.content,
    tags: body.tags ? JSON.stringify(body.tags) : null,
    createdAt: new Date(),
  };

  await db.insert(schema.ideas).values(idea);
  return c.json(idea, 201);
});

// PATCH /api/ideas/:id - Update an idea
ideaRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<Partial<{
    content: string;
    projectId: string | null;
    tags: string[];
  }>>();
  const db = getDb();

  const updates: Record<string, unknown> = {};
  if (body.content !== undefined) updates.content = body.content;
  if (body.projectId !== undefined) updates.projectId = body.projectId;
  if (body.tags !== undefined) updates.tags = JSON.stringify(body.tags);

  await db.update(schema.ideas).set(updates).where(eq(schema.ideas.id, id));

  const [updated] = await db.select().from(schema.ideas).where(eq(schema.ideas.id, id));
  if (!updated) return c.json({ error: "Idea not found" }, 404);
  return c.json(updated);
});

// DELETE /api/ideas/:id - Delete an idea
ideaRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const db = getDb();
  await db.delete(schema.ideas).where(eq(schema.ideas.id, id));
  return c.json({ deleted: id });
});

// POST /api/ideas/:id/to-task - Convert idea to task
ideaRoutes.post("/:id/to-task", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ projectId: string }>();
  const db = getDb();

  const [idea] = await db.select().from(schema.ideas).where(eq(schema.ideas.id, id));
  if (!idea) return c.json({ error: "Idea not found" }, 404);

  const now = new Date();
  const taskId = `task_${Date.now().toString(36)}`;

  const task = {
    id: taskId,
    projectId: body.projectId,
    title: idea.content.slice(0, 100),
    description: idea.content,
    status: "pending" as const,
    priority: 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.tasks).values(task);
  await db.delete(schema.ideas).where(eq(schema.ideas.id, id));

  return c.json(task, 201);
});
