import { parseArgs } from "node:util";

const BANNER = `
  ╔═══════════════════════════════╗
  ║         CrewDeck v0.1         ║
  ╚═══════════════════════════════╝
`;

const HELP = `Usage: crewdeck [command] [options]

Commands:
  (none)       Launch the dashboard server (default)
  idea <text>  Capture an idea to the inbox
  status       Show projects and agents status
  tasks        List tasks by project

Server options:
  -p, --port <number>   Port (default: 4200)
  -t, --tunnel          Enable Cloudflare tunnel
  --no-open             Don't open browser

Examples:
  crewdeck                        # Launch dashboard
  crewdeck --tunnel               # Launch with tunnel
  crewdeck idea "Fix the navbar"  # Capture an idea
  crewdeck status                 # Show status
  crewdeck tasks                  # List all tasks
`;

// Detect subcommand (first positional arg)
const args = process.argv.slice(2);
const subcommand = args[0] && !args[0].startsWith("-") ? args[0] : null;

if (args.includes("--help") || args.includes("-h")) {
  console.log(HELP);
  process.exit(0);
}

if (subcommand === "idea") {
  await runIdea(args.slice(1));
} else if (subcommand === "status") {
  await runStatus();
} else if (subcommand === "tasks") {
  await runTasks();
} else {
  await runServer(subcommand ? args : args);
}

// ─── Subcommands ────────────────────────────────────────────

async function runServer(rawArgs: string[]) {
  const { values } = parseArgs({
    args: rawArgs,
    options: {
      port: { type: "string", short: "p", default: "4200" },
      tunnel: { type: "boolean", short: "t", default: false },
      open: { type: "boolean", short: "o", default: true },
    },
    allowNegative: true,
  });

  const port = parseInt(values.port!, 10);
  console.log(BANNER);

  const { startServer } = await import("./server/index.js");
  await startServer({ port, tunnel: values.tunnel!, open: values.open! });
}

async function runIdea(remainingArgs: string[]) {
  const content = remainingArgs.join(" ").trim();
  if (!content) {
    console.error("  Usage: crewdeck idea <text>");
    process.exit(1);
  }

  const { getDb, schema } = await import("./db/index.js");
  const db = getDb();
  const id = `idea_${Date.now().toString(36)}`;
  const now = new Date();

  await db.insert(schema.ideas).values({
    id,
    content,
    projectId: null,
    tags: null,
    createdAt: now,
  });

  console.log(`  💡 Idée capturée : "${content}"`);
}

async function runStatus() {
  const { getDb, schema } = await import("./db/index.js");
  const db = getDb();

  const projects = await db.select().from(schema.projects);
  const agents = await db.select().from(schema.agents);
  const tasks = await db.select().from(schema.tasks);
  const ideas = await db.select().from(schema.ideas);

  console.log(BANNER);
  console.log(`  📊 Status`);
  console.log(`  ─────────────────────────────`);
  console.log(`  Projets : ${projects.length}`);
  console.log(`  Tâches  : ${tasks.length} (${tasks.filter((t) => t.status === "pending").length} pending, ${tasks.filter((t) => t.status === "in_progress").length} in progress, ${tasks.filter((t) => t.status === "done").length} done)`);
  console.log(`  Agents  : ${agents.length} (${agents.filter((a) => a.status === "busy").length} busy, ${agents.filter((a) => a.status === "idle").length} idle)`);
  console.log(`  Idées   : ${ideas.length}`);
  console.log();

  if (projects.length > 0) {
    console.log(`  Projets :`);
    for (const p of projects) {
      const pTasks = tasks.filter((t) => t.projectId === p.id);
      const pAgent = agents.find((a) => a.projectId === p.id && a.status !== "stopped");
      const agentLabel = pAgent ? ` [agent: ${pAgent.status}]` : "";
      console.log(`    • ${p.name} — ${pTasks.length} tâches${agentLabel}`);
    }
    console.log();
  }
}

async function runTasks() {
  const { getDb, schema } = await import("./db/index.js");
  const db = getDb();

  const projects = await db.select().from(schema.projects);
  const tasks = await db.select().from(schema.tasks);

  console.log(BANNER);

  if (tasks.length === 0) {
    console.log("  Aucune tâche.");
    return;
  }

  for (const p of projects) {
    const pTasks = tasks.filter((t) => t.projectId === p.id);
    if (pTasks.length === 0) continue;

    console.log(`  📁 ${p.name}`);
    for (const t of pTasks) {
      const icon = t.status === "done" ? "✓" : t.status === "in_progress" ? "▸" : "○";
      const color = t.status === "done" ? "2" : t.status === "in_progress" ? "3" : "0";
      console.log(`    \x1b[3${color}m${icon}\x1b[0m ${t.title} \x1b[90m(${t.status})\x1b[0m`);
    }
    console.log();
  }
}
