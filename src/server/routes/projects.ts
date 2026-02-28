import { Hono } from "hono";

export const projectRoutes = new Hono();

// GET /api/projects - List all projects
projectRoutes.get("/", async (c) => {
  // TODO: query db
  return c.json([]);
});

// POST /api/projects - Create a project
projectRoutes.post("/", async (c) => {
  const body = await c.req.json();
  // TODO: insert into db
  return c.json(body, 201);
});

// GET /api/projects/:id - Get project details
projectRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  // TODO: query db
  return c.json({ id });
});

// DELETE /api/projects/:id - Delete a project
projectRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  // TODO: delete from db
  return c.json({ deleted: id });
});
