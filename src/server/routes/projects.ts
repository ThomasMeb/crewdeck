import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../../db/index.js";

export const projectRoutes = new Hono();

// GET /api/projects - List all projects
projectRoutes.get("/", async (c) => {
  const db = getDb();
  const rows = await db.select().from(schema.projects).orderBy(schema.projects.updatedAt);
  return c.json(rows);
});

// POST /api/projects - Create a project
projectRoutes.post("/", async (c) => {
  const body = await c.req.json<{ name: string; path: string; description?: string; color?: string }>();
  const db = getDb();
  const now = new Date();
  const id = `proj_${Date.now().toString(36)}`;

  const project = {
    id,
    name: body.name,
    path: body.path,
    description: body.description ?? null,
    color: body.color ?? "#6366f1",
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.projects).values(project);
  return c.json(project, 201);
});

// GET /api/projects/:id - Get project details
projectRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const db = getDb();
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, id));
  if (!project) return c.json({ error: "Project not found" }, 404);
  return c.json(project);
});

// PATCH /api/projects/:id - Update a project
projectRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<Partial<{ name: string; description: string; color: string }>>();
  const db = getDb();

  await db
    .update(schema.projects)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(schema.projects.id, id));

  const [updated] = await db.select().from(schema.projects).where(eq(schema.projects.id, id));
  if (!updated) return c.json({ error: "Project not found" }, 404);
  return c.json(updated);
});

// DELETE /api/projects/:id - Delete a project
projectRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const db = getDb();
  await db.delete(schema.tasks).where(eq(schema.tasks.projectId, id));
  await db.delete(schema.ideas).where(eq(schema.ideas.projectId, id));
  await db.delete(schema.projects).where(eq(schema.projects.id, id));
  return c.json({ deleted: id });
});

// POST /api/projects/scan - Scan filesystem for git repos
projectRoutes.post("/scan", async (c) => {
  const body = await c.req.json<{ baseDir?: string }>();
  const { scanProjects } = await import("../../core/scanner.js");
  const { resolve, dirname } = await import("node:path");

  // Default: scan parent of cwd (so `npx crewdeck` in ~/Code/crewdeck scans ~/Code)
  let dir = body.baseDir || "..";
  dir = resolve(process.cwd(), dir);

  const found = await scanProjects(dir);
  return c.json(found);
});
