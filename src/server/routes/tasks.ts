import { Hono } from "hono";

export const taskRoutes = new Hono();

// GET /api/tasks - List tasks (optionally filtered by project)
taskRoutes.get("/", async (c) => {
  const projectId = c.req.query("projectId");
  // TODO: query db
  return c.json([]);
});

// POST /api/tasks - Create a task
taskRoutes.post("/", async (c) => {
  const body = await c.req.json();
  // TODO: insert into db
  return c.json(body, 201);
});

// PATCH /api/tasks/:id - Update a task
taskRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  // TODO: update in db
  return c.json({ id, ...body });
});

// DELETE /api/tasks/:id - Delete a task
taskRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  // TODO: delete from db
  return c.json({ deleted: id });
});
