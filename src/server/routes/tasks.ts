import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

export const taskRoutes = new Hono();

// GET /api/tasks - List tasks (optionally filtered by project)
taskRoutes.get("/", async (c) => {
  const projectId = c.req.query("projectId");
  const db = getDb();

  if (projectId) {
    const rows = await db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.projectId, projectId))
      .orderBy(schema.tasks.priority);
    return c.json(rows);
  }

  const rows = await db.select().from(schema.tasks).orderBy(schema.tasks.createdAt);
  return c.json(rows);
});

// POST /api/tasks - Create a task
taskRoutes.post("/", async (c) => {
  const body = await c.req.json<{
    projectId: string;
    title: string;
    description?: string;
    priority?: number;
  }>();
  const db = getDb();
  const now = new Date();
  const id = `task_${Date.now().toString(36)}`;

  const task = {
    id,
    projectId: body.projectId,
    title: body.title,
    description: body.description ?? null,
    status: "pending" as const,
    priority: body.priority ?? 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.tasks).values(task);
  return c.json(task, 201);
});

// GET /api/tasks/:id - Get a task
taskRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const db = getDb();
  const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
  if (!task) return c.json({ error: "Task not found" }, 404);
  return c.json(task);
});

// PATCH /api/tasks/:id - Update a task
taskRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<Partial<{
    title: string;
    description: string;
    status: "pending" | "in_progress" | "done" | "cancelled";
    priority: number;
  }>>();
  const db = getDb();

  await db
    .update(schema.tasks)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(schema.tasks.id, id));

  const [updated] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
  if (!updated) return c.json({ error: "Task not found" }, 404);
  return c.json(updated);
});

// DELETE /api/tasks/:id - Delete a task
taskRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const db = getDb();
  await db.delete(schema.tasks).where(eq(schema.tasks.id, id));
  return c.json({ deleted: id });
});
