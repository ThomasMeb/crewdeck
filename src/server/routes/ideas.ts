import { Hono } from "hono";

export const ideaRoutes = new Hono();

// GET /api/ideas - List ideas (optionally filtered by project)
ideaRoutes.get("/", async (c) => {
  const projectId = c.req.query("projectId");
  // TODO: query db
  return c.json([]);
});

// POST /api/ideas - Capture an idea
ideaRoutes.post("/", async (c) => {
  const body = await c.req.json();
  // TODO: insert into db
  return c.json(body, 201);
});

// PATCH /api/ideas/:id - Update an idea
ideaRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  // TODO: update in db
  return c.json({ id, ...body });
});

// DELETE /api/ideas/:id - Delete an idea
ideaRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  // TODO: delete from db
  return c.json({ deleted: id });
});
