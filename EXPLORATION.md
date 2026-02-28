# Agent HQ — Exploration technique approfondie

> Dashboard visuel de gestion d'agents Claude.
> Architecture local-first avec tunnel securise pour acces distant.
> Derniere mise a jour : 28 fevrier 2026

---

## 1. Le probleme (vecu par Thomas, partage par des milliers)

### Situation actuelle

```
Terminal 1: claude (JobScout — "ajoute le endpoint /stats")
Terminal 2: claude (Grada — "debug le daily trade")
Terminal 3: claude (mebarki.dev — "update le portfolio")
Terminal 4: claude (brainstorming — "explore le projet 4")
+ 10 idees dans la tete qui se perdent
+ 3 choses a faire "quand j'aurai le temps"
+ Aucune vue d'ensemble
```

### Problemes concrets

| Probleme | Frequence | Impact |
|----------|-----------|--------|
| "Ou en est l'agent sur le Projet X ?" | Plusieurs fois/jour | Switch de terminal, perte de focus |
| "J'ai une idee mais je suis occupe" | Quotidien | Idee perdue definitivement |
| "Qu'est-ce que j'avais demande a l'agent ?" | Quotidien | Re-lecture de logs CLI |
| "Quel projet prioriser aujourd'hui ?" | Chaque matin | Paralysie decisionnelle |
| "L'agent attend ma reponse et je ne l'ai pas vu" | Frequent | Agent bloque, temps perdu |
| "Je veux reprendre le contexte d'hier" | Chaque session | Reconstitution mentale couteuse |
| "J'ai fait un truc cool, je veux le noter" | Frequent | Se perd dans des fichiers disperses |

### Ce qui existe vs ce qui manque

| Outil | Ce qu'il fait | Ce qu'il ne fait PAS |
|-------|--------------|---------------------|
| Claude Code CLI | Agent interactif puissant | Pas de vue multi-projets |
| VS Code multi-agent | IDE + agents dans l'editeur | Pas de gestion de projets/idees |
| CrewAI Studio | Workflow builder (dag/flow) | Pas un cockpit de suivi temps reel |
| Flowise | No-code agent builder | Pas pour des vrais projets de code |
| GitHub Projects | Kanban de taches | Pas d'agents, pas d'IA |
| Notion/Linear | Gestion de projet | Pas d'integration agent |
| claude-code-hooks-observability | Monitoring d'events hooks | CLI-only, pas de UI riche |

**Le gap** : personne ne combine gestion de projets + orchestration d'agents + capture d'idees + vue visuelle temps reel.

---

## 2. Concepts fondamentaux du produit

### Les 4 piliers

```
┌─────────────────────────────────────────────────────────────┐
│                      AGENT HQ                                │
│                                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ PROJETS  │  │ AGENTS   │  │  IDEES   │  │  CHAT    │   │
│  │          │  │          │  │          │  │          │   │
│  │ Organiser│  │Orchestrer│  │ Capturer │  │Dialoguer │   │
│  │ prioriser│  │ suivre   │  │ trier    │  │ diriger  │   │
│  │ planifier│  │ streamer │  │ assigner │  │ reprendre│   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Metaphore visuelle : "L'Atelier"

Pas un bureau corporate. Pas un dashboard SaaS generique. **Un atelier de craftsman** ou des agents travaillent a differents postes :

- **L'atelier** = la vue principale. Chaque projet est un **poste de travail** (etabli, bureau, machine)
- **Les agents** = des personnages qui travaillent a leur poste. Animations : taper sur un clavier, lire un ecran, reflechir (bulle de pensee), lever la main (besoin d'aide)
- **L'inbox** = un tableau d'affichage ou tombent les post-its (idees)
- **Le chat** = s'approcher d'un agent pour lui parler
- **Les notifications** = des bulles qui apparaissent au-dessus des agents

L'idee : quand tu ouvres l'app, tu VOIS immediatement l'etat de tout. Pas besoin de lire des logs.

### Etats visuels d'un agent

| Etat | Animation | Signification |
|------|-----------|---------------|
| Working | Tape sur un clavier, particules de code | Agent en cours d'execution |
| Thinking | Bulle de pensee, leger mouvement | Agent reflechit (thinking tokens) |
| Needs input | Main levee, badge rouge | Agent attend une reponse de l'utilisateur |
| Idle | Assis, leger idle animation | Pas de tache en cours |
| Done | Pouce leve, confetti | Tache terminee |
| Error | Alarme rouge, expression souciante | Erreur rencontree |
| Tool use | Animation specifique (Read=loupe, Write=stylo, Bash=terminal) | Utilisation d'un outil |

---

## 3. Architecture : Local-First + Tunnel

### 3.0 Pourquoi local-first (et pas cloud SaaS)

**Contrainte decouverte :** Les tokens OAuth de Claude Code (`sk-ant-oat01-...`) sont
verrouilles au CLI. Ils ne fonctionnent PAS dans des apps tierces cloud. La feature
request (#18340) a ete fermee "not planned" par Anthropic. Forcer une cle API
(`sk-ant-api03-...`) imposerait un cout eleve aux utilisateurs (~$50-100+/mois API
vs $20-100/mois abo Pro/Max qu'ils paient deja).

**La solution :** tourner en local sur la machine de l'utilisateur, ou Claude Code
est deja authentifie. Le Claude Agent SDK spawne des processus Claude Code qui
reutilisent l'authentification existante (abo Pro/Max). Zero cout supplementaire.

**Comparaison :**

| Aspect | Cloud SaaS | Local-First |
|--------|-----------|-------------|
| Cout pour l'utilisateur | Cle API = $50-100+/mois en plus | $0 (abo Pro/Max deja paye) |
| Acces aux fichiers locaux | Clone repos sur serveur | Acces direct, instantane |
| Vie privee | Code transite par notre serveur | Rien ne quitte la machine |
| Cout infra pour nous | Serveurs pour les agents | Quasi-zero |
| Acces distant | Natif | Via tunnel securise |
| Installation | Zero (web) | `npm install -g agent-hq` |

### 3.1 Vue d'ensemble

```
┌──────────────────────────────────────────────────────────────────────┐
│                    MACHINE DE L'UTILISATEUR                           │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                 Agent HQ (process Node.js local)              │    │
│  │                                                                │    │
│  │  ┌─────────────────────┐     ┌──────────────────────────┐    │    │
│  │  │   Web UI Server     │     │   Agent Orchestrator      │    │    │
│  │  │   (Next.js)         │     │                          │    │    │
│  │  │                     │     │   Claude Agent SDK (TS)  │    │    │
│  │  │   localhost:4200    │◄───►│   ├── createSession()    │    │    │
│  │  │                     │ SSE │   ├── session.send()     │    │    │
│  │  │   Atelier View      │     │   ├── session.stream()   │    │    │
│  │  │   Project View      │     │   └── listSessions()     │    │    │
│  │  │   Idea Inbox        │     │                          │    │    │
│  │  │   Chat              │     │   Reutilise l'auth       │    │    │
│  │  │                     │     │   Claude Code locale     │    │    │
│  │  └─────────────────────┘     │   (abo Pro/Max du user)  │    │    │
│  │           │                   └─────────────┬────────────┘    │    │
│  │           │                                  │                │    │
│  │           │                   ┌──────────────▼─────────────┐  │    │
│  │           │                   │   Acces direct aux repos   │  │    │
│  │           │                   │   ~/Code/JobScout/         │  │    │
│  │           │                   │   ~/Code/Grada/            │  │    │
│  │           │                   │   ~/Code/mebarki.dev/      │  │    │
│  │           │                   └────────────────────────────┘  │    │
│  │           │                                                    │    │
│  │  ┌────────▼──────────────────────────────────────────────┐    │    │
│  │  │               Data Layer (SQLite local)                │    │    │
│  │  │   ├── projects, tasks, ideas, agents, messages         │    │    │
│  │  │   ├── Fichier unique : ~/.agent-hq/data.db             │    │    │
│  │  │   └── Backup auto (optionnel → cloud)                  │    │    │
│  │  └───────────────────────────────────────────────────────┘    │    │
│  └──────────────────────────────────────────────────────────────┘    │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                 Tunnel securise (optionnel)                    │    │
│  │                                                                │    │
│  │   `agent-hq tunnel`                                           │    │
│  │   → Cloudflare Tunnel / ngrok                                 │    │
│  │   → https://{user-id}.agenthq.dev                            │    │
│  │   → Accessible depuis telephone, tablette, autre PC          │    │
│  │   → Protege par mot de passe / token                         │    │
│  │   → L'agent tourne toujours en local                         │    │
│  │   → Seul le UI est expose (pas les fichiers)                 │    │
│  └──────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
            │ tunnel HTTPS                    │ Claude API
            ▼                                  ▼
┌───────────────────────┐         ┌──────────────────────┐
│  Telephone / autre PC │         │  Anthropic API       │
│  (navigateur web)     │         │  (via auth locale)   │
│                       │         │                      │
│  Voir les agents      │         │  Pro/Max subscription│
│  Capturer des idees   │         │  Zero cout supp.     │
│  Chat avec un agent   │         │                      │
│  Recevoir notifs      │         │                      │
└───────────────────────┘         └──────────────────────┘
```

### 3.2 Installation et lancement

```bash
# Installation globale
npm install -g agent-hq

# Premier lancement
agent-hq

# → Detecte automatiquement l'auth Claude Code existante
# → Scanne les repos git dans le repertoire courant
# → Ouvre http://localhost:4200 dans le navigateur
# → Pret en 3 secondes
```

```bash
# Avec tunnel pour acces distant
agent-hq --tunnel

# → Cree un tunnel Cloudflare
# → Affiche : https://abc123.agenthq.dev
# → Protege par un token genere automatiquement
# → Accessible depuis n'importe ou
```

```bash
# Options
agent-hq --port 4200          # port custom
agent-hq --dir ~/Code         # repertoire des projets
agent-hq --tunnel --password   # tunnel avec mot de passe
agent-hq --daemon              # tourne en arriere-plan
```

### 3.3 Agent Orchestrator — Le coeur du systeme

```typescript
// src/orchestrator.ts — Gestion des agents Claude (local)

import {
  unstable_v2_createSession,
  unstable_v2_resumeSession,
  listSessions,
  type SDKMessage,
  type SDKSession,
} from "@anthropic-ai/claude-agent-sdk";
import { EventEmitter } from "events";

interface AgentInstance {
  id: string;
  projectId: string;
  session: SDKSession;
  status: "idle" | "working" | "thinking" | "needs_input" | "done" | "error";
  currentTask: string | null;
}

class AgentOrchestrator extends EventEmitter {
  private agents: Map<string, AgentInstance> = new Map();

  // Creer un nouvel agent pour un projet
  // Utilise l'auth Claude Code LOCALE — pas de cle API necessaire
  async spawnAgent(projectId: string, config: AgentConfig): Promise<string> {
    const session = unstable_v2_createSession({
      model: config.model || "claude-sonnet-4-6",
      systemPrompt: {
        type: "preset",
        preset: "claude_code",
        append: `Tu travailles sur le projet "${config.projectName}".
                 Contexte: ${config.context}`,
      },
      cwd: config.repoPath,   // Acces DIRECT au repo local
      tools: { type: "preset", preset: "claude_code" },
      permissionMode: "acceptEdits",
      settingSources: ["project"], // Charge les CLAUDE.md du projet
    });

    const agentId = crypto.randomUUID();
    this.agents.set(agentId, {
      id: agentId,
      projectId,
      session,
      status: "idle",
      currentTask: null,
    });

    return agentId;
  }

  // Assigner une tache a un agent
  async assignTask(agentId: string, task: Task): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error("Agent not found");

    agent.status = "working";
    agent.currentTask = task.id;
    this.emit("agent_event", {
      agentId,
      type: "status_change",
      data: { status: "working", task: task.title },
    });

    await agent.session.send(task.description);

    for await (const msg of agent.session.stream()) {
      this.processMessage(agentId, msg);
    }

    agent.status = "done";
    agent.currentTask = null;
    this.emit("agent_event", {
      agentId,
      type: "status_change",
      data: { status: "done", task: task.title },
    });
  }

  // Envoyer un message a un agent (chat)
  async chat(agentId: string, message: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error("Agent not found");

    agent.status = "working";
    await agent.session.send(message);

    for await (const msg of agent.session.stream()) {
      this.processMessage(agentId, msg);
    }

    agent.status = "idle";
  }

  // Reprendre un agent d'une session precedente
  async resumeAgent(projectId: string, sessionId: string): Promise<string> {
    const session = unstable_v2_resumeSession(sessionId, {
      model: "claude-sonnet-4-6",
    });

    const agentId = crypto.randomUUID();
    this.agents.set(agentId, {
      id: agentId,
      projectId,
      session,
      status: "idle",
      currentTask: null,
    });

    return agentId;
  }

  // Decouvrir les sessions existantes de Claude Code pour un projet
  async discoverSessions(projectDir: string): Promise<SessionInfo[]> {
    return listSessions({ dir: projectDir, limit: 20 });
  }

  // Traiter les messages de l'agent et emettre les events
  private processMessage(agentId: string, msg: SDKMessage): void {
    switch (msg.type) {
      case "assistant":
        const text = msg.message.content
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("");
        this.emit("agent_event", {
          agentId,
          type: "text",
          data: { content: text },
        });
        break;

      case "tool_use":
        this.emit("agent_event", {
          agentId,
          type: "tool_use",
          data: { tool: msg.tool_name, input: msg.tool_input },
        });
        break;

      case "result":
        this.emit("agent_event", {
          agentId,
          type: "result",
          data: { result: msg.result, cost: msg.cost_usd },
        });
        break;
    }
  }
}
```

### 3.4 Streaming temps reel : SSE (Server-Sent Events)

**Pourquoi SSE et pas WebSocket :**
- Les agents envoient des updates → le client ecoute (unidirectionnel)
- Le client envoie des commandes via HTTP POST classique
- SSE est natif dans les navigateurs, pas besoin de lib
- 95% des cas real-time sont unidirectionnels
- Fonctionne a travers le tunnel Cloudflare sans config

```typescript
// src/server/routes/events.ts — SSE endpoint

export function createSSEHandler(orchestrator: AgentOrchestrator) {
  return (req: Request): Response => {
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      start(controller) {
        const handler = (event: AgentEvent) => {
          const data = `data: ${JSON.stringify(event)}\n\n`;
          controller.enqueue(encoder.encode(data));
        };

        orchestrator.on("agent_event", handler);

        // Heartbeat
        const heartbeat = setInterval(() => {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        }, 30000);

        req.signal.addEventListener("abort", () => {
          orchestrator.off("agent_event", handler);
          clearInterval(heartbeat);
          controller.close();
        });
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  };
}
```

```typescript
// Frontend : hook React pour ecouter les events

function useAgentEvents() {
  const [agents, setAgents] = useState<Map<string, AgentState>>(new Map());

  useEffect(() => {
    const eventSource = new EventSource("/api/events");

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);

      setAgents((prev) => {
        const next = new Map(prev);
        const agent = next.get(data.agentId) || createDefaultAgent(data.agentId);

        switch (data.type) {
          case "status_change":
            agent.status = data.data.status;
            agent.currentTask = data.data.task;
            break;
          case "text":
            agent.lastOutput = data.data.content;
            break;
          case "tool_use":
            agent.currentTool = data.data.tool;
            break;
          case "result":
            agent.lastResult = data.data.result;
            agent.totalCost += data.data.cost || 0;
            break;
        }

        next.set(data.agentId, { ...agent });
        return next;
      });
    };

    return () => eventSource.close();
  }, []);

  return agents;
}
```

### 3.5 Data Layer : SQLite local (pas Supabase)

**Pourquoi SQLite et pas Supabase :**
- Local-first = pas de serveur externe pour les donnees
- SQLite est embarque, zero config, zero cout
- Fichier unique `~/.agent-hq/data.db` — facile a backup
- better-sqlite3 (sync, rapide) ou drizzle-orm pour le typage

```sql
-- Schema SQLite — ~/.agent-hq/data.db

CREATE TABLE projects (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  description TEXT,
  repo_path TEXT NOT NULL,        -- chemin local absolu
  color TEXT DEFAULT '#6366f1',
  icon TEXT DEFAULT 'folder',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'paused')),
  config TEXT DEFAULT '{}',       -- JSON : model, system prompt, etc.
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  project_id TEXT NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'blocked')),
  priority INTEGER DEFAULT 0,
  agent_id TEXT,
  session_id TEXT,                -- Claude Agent SDK session ID
  result TEXT,
  cost_usd REAL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE TABLE ideas (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  content TEXT NOT NULL,
  project_id TEXT REFERENCES projects(id),  -- null = inbox global
  task_id TEXT REFERENCES tasks(id),        -- null = pas converti
  tags TEXT DEFAULT '[]',         -- JSON array
  status TEXT DEFAULT 'inbox' CHECK (status IN ('inbox', 'assigned', 'converted', 'archived')),
  source TEXT DEFAULT 'web' CHECK (source IN ('web', 'tunnel', 'telegram', 'voice', 'cli')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE agents (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  project_id TEXT NOT NULL REFERENCES projects(id),
  name TEXT DEFAULT 'Agent',
  session_id TEXT,
  status TEXT DEFAULT 'idle',
  current_task_id TEXT REFERENCES tasks(id),
  model TEXT DEFAULT 'claude-sonnet-4-6',
  total_cost_usd REAL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  last_active_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  agent_id TEXT NOT NULL REFERENCES agents(id),
  task_id TEXT REFERENCES tasks(id),
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool_use', 'tool_result')),
  content TEXT NOT NULL,
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE events (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  agent_id TEXT NOT NULL REFERENCES agents(id),
  type TEXT NOT NULL,
  data TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Index pour les requetes frequentes
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_ideas_status ON ideas(status);
CREATE INDEX idx_agents_project ON agents(project_id);
CREATE INDEX idx_messages_agent ON messages(agent_id);
CREATE INDEX idx_events_agent ON events(agent_id);
```

**Avantages vs Supabase cloud :**
- Zero latence (tout est local)
- Pas de compte/service externe
- Pas de RLS necessaire (un seul utilisateur)
- Backup = copier un fichier
- Fonctionne hors ligne

### 3.6 Tunnel securise — Acces distant

Le tunnel est la piece maitresse qui rend l'architecture local-first
aussi pratique qu'un SaaS cloud.

```typescript
// src/tunnel.ts — Tunnel Cloudflare pour acces distant

import { spawn } from "child_process";
import crypto from "crypto";

interface TunnelConfig {
  port: number;
  password?: string;
  subdomain?: string;
}

class TunnelManager {
  private tunnelProcess: ChildProcess | null = null;
  private accessToken: string;

  constructor() {
    // Generer un token d'acces unique
    this.accessToken = crypto.randomBytes(32).toString("hex");
  }

  async start(config: TunnelConfig): Promise<string> {
    // Option 1 : Cloudflare Tunnel (gratuit, rapide, fiable)
    // Prerequis : cloudflared installe (brew install cloudflared)
    this.tunnelProcess = spawn("cloudflared", [
      "tunnel",
      "--url", `http://localhost:${config.port}`,
      "--no-autoupdate",
    ]);

    // Cloudflared affiche l'URL du tunnel sur stderr
    return new Promise((resolve) => {
      this.tunnelProcess!.stderr!.on("data", (data: Buffer) => {
        const match = data.toString().match(/https:\/\/[^\s]+\.trycloudflare\.com/);
        if (match) {
          resolve(match[0]);
        }
      });
    });
  }

  // Middleware d'auth pour le tunnel
  authMiddleware(req: Request): boolean {
    // En localhost : pas d'auth necessaire
    const host = req.headers.get("host") || "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return true;
    }

    // Via tunnel : verifier le token
    const token = req.headers.get("x-agent-hq-token")
      || new URL(req.url).searchParams.get("token");
    return token === this.accessToken;
  }

  stop(): void {
    this.tunnelProcess?.kill();
  }
}
```

**Comment ca marche pour l'utilisateur :**

```bash
$ agent-hq --tunnel

  Agent HQ v1.0.0
  Local:   http://localhost:4200
  Tunnel:  https://autumn-forest-abc123.trycloudflare.com
  Token:   a1b2c3d4e5f6...

  Scannez le QR code ou copiez l'URL + token
  pour acceder depuis votre telephone.

  3 projets detectes dans ~/Code/
  Auth Claude Code : Pro (connecte)
```

**Depuis le telephone :**
1. Ouvrir l'URL du tunnel dans le navigateur
2. Entrer le token (une seule fois, sauvegarde en cookie)
3. Voir les agents, capturer des idees, chatter avec un agent
4. Tout fonctionne — l'agent tourne sur la machine locale

**Securite du tunnel :**
- Token unique genere a chaque demarrage (ou persistant si configure)
- HTTPS obligatoire (Cloudflare gere le certificat)
- Le tunnel expose SEULEMENT le serveur web, pas le filesystem
- Rate limiting integre
- Option : mot de passe custom au lieu du token

### 3.7 Detection automatique des projets

Au demarrage, Agent HQ scanne le repertoire de travail :

```typescript
// src/scanner.ts — Detection des projets

import { glob } from "glob";
import { existsSync, readFileSync } from "fs";
import path from "path";

interface DetectedProject {
  name: string;
  path: string;
  hasGit: boolean;
  hasClaude: boolean;   // CLAUDE.md present
  language: string;     // detect depuis package.json, pyproject.toml, etc.
  lastModified: Date;
}

async function scanProjects(rootDir: string): Promise<DetectedProject[]> {
  const projects: DetectedProject[] = [];

  // Trouver tous les repos git (1 niveau de profondeur)
  const gitDirs = await glob("*/.git", { cwd: rootDir });

  for (const gitDir of gitDirs) {
    const projectPath = path.join(rootDir, path.dirname(gitDir));
    const projectName = path.basename(projectPath);

    projects.push({
      name: projectName,
      path: projectPath,
      hasGit: true,
      hasClaude: existsSync(path.join(projectPath, "CLAUDE.md")),
      language: detectLanguage(projectPath),
      lastModified: getLastModified(projectPath),
    });
  }

  return projects.sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime());
}

function detectLanguage(projectPath: string): string {
  if (existsSync(path.join(projectPath, "package.json"))) return "typescript";
  if (existsSync(path.join(projectPath, "pyproject.toml"))) return "python";
  if (existsSync(path.join(projectPath, "requirements.txt"))) return "python";
  if (existsSync(path.join(projectPath, "Cargo.toml"))) return "rust";
  if (existsSync(path.join(projectPath, "go.mod"))) return "go";
  return "unknown";
}
```

**Premier lancement :**

```
$ cd ~/Code && agent-hq

  Projets detectes :
  ┌─────────────────────────────────────────┐
  │  JobScout     typescript  CLAUDE.md  ✅ │
  │  Grada        python      CLAUDE.md  ✅ │
  │  mebarki.dev  typescript  -          │
  │  portfolio    python      CLAUDE.md  ✅ │
  └─────────────────────────────────────────┘

  4 projets importes. Ouvrir http://localhost:4200
```

### 3.8 Integration avec les sessions Claude Code existantes

Un avantage unique de l'architecture locale : on peut decouvrir et reprendre
les sessions Claude Code que l'utilisateur a deja lancees depuis le terminal.

```typescript
// Decouvrir les sessions passees d'un projet
const sessions = await listSessions({ dir: "/home/thomas/Code/JobScout" });

// Resultat :
// [
//   {
//     sessionId: "abc-123",
//     summary: "Add /stats endpoint with aggregation",
//     lastModified: 1740750000000,
//     gitBranch: "feature/stats",
//     cwd: "/home/thomas/Code/JobScout"
//   },
//   {
//     sessionId: "def-456",
//     summary: "Fix OAuth callback redirect",
//     lastModified: 1740660000000,
//     gitBranch: "fix/oauth",
//     cwd: "/home/thomas/Code/JobScout"
//   }
// ]

// Reprendre une session dans l'UI
const session = unstable_v2_resumeSession("abc-123", {
  model: "claude-sonnet-4-6",
});
```

**UX :** Dans la vue projet, un onglet "Sessions" affiche toutes les conversations
passees (CLI ou Agent HQ). On peut cliquer pour voir l'historique ou reprendre.

---

## 4. Features : MVP vs Mature

### Phase 1 — MVP (5-6 semaines)

**Objectif : valider que les gens veulent un cockpit visuel pour leurs agents.**

#### 4.1 Vue "Atelier" (Dashboard principal)

```
┌──────────────────────────────────────────────────────────────┐
│  Agent HQ                              [+ Projet] [Idee]    │
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  JobScout    │  │    Grada     │  │  mebarki.dev │      │
│  │  ┌────────┐  │  │  ┌────────┐  │  │  ┌────────┐  │      │
│  │  │ Agent 1 │  │  │  │ Agent 2 │  │  │  │ Agent 3 │  │      │
│  │  │ Working │  │  │  │ Idle    │  │  │  │ Done    │  │      │
│  │  └────────┘  │  │  └────────┘  │  │  └────────┘  │      │
│  │              │  │              │  │              │      │
│  │ > Adding     │  │ Idle         │  │ Deployed     │      │
│  │   /stats     │  │              │  │   portfolio  │      │
│  │   endpoint   │  │ 2 tasks      │  │              │      │
│  │              │  │ pending      │  │ 0 tasks      │      │
│  │ 3/5 tasks    │  │              │  │ pending      │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Inbox (3)                                            │    │
│  │ * "Ajouter dark mode a JobScout"            [> Task] │    │
│  │ * "Explorer l'idee de coach echecs IA"      [> Task] │    │
│  │ * "Verifier les couts API de Grada"         [> Task] │    │
│  └─────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────┘
```

**Implementation :**
- Layout CSS Grid responsive
- Cartes de projets avec statut agent
- Framer Motion pour les transitions d'etat
- SSE pour les updates temps reel

#### 4.2 Vue Projet (detail)

```
┌──────────────────────────────────────────────────────────────┐
│  < Atelier    JobScout                                [+]    │
│                                                              │
│  ┌──── TACHES ────────────────────┐  ┌──── AGENT ─────────┐ │
│  │                                │  │                     │ │
│  │  TODO                          │  │  Agent 1            │ │
│  │  ┌─────────────────────────┐  │  │  Status: Working    │ │
│  │  │ - Fix scraper APEC     │  │  │  Task: Adding /stats│ │
│  │  │ - Add email templates  │  │  │  Cost: $0.12        │ │
│  │  └─────────────────────────┘  │  │                     │ │
│  │                                │  │  -- Live Output --  │ │
│  │  IN PROGRESS                   │  │  Reading api.py...  │ │
│  │  ┌─────────────────────────┐  │  │  Adding endpoint    │ │
│  │  │ > Add /stats endpoint  │  │  │  /api/stats with    │ │
│  │  └─────────────────────────┘  │  │  aggregation...     │ │
│  │                                │  │                     │ │
│  │  DONE                          │  │  -- Chat ---------- │ │
│  │  ┌─────────────────────────┐  │  │  [Message input...] │ │
│  │  │ x Deploy frontend     │  │  │  [Send]             │ │
│  │  │ x Fix OAuth callback  │  │  │                     │ │
│  │  └─────────────────────────┘  │  └─────────────────────┘ │
│  └────────────────────────────────┘                          │
└──────────────────────────────────────────────────────────────┘
```

**Implementation :**
- Kanban simple (3 colonnes) a gauche — drag & drop (dnd-kit)
- Panel agent a droite — output live (SSE) + chat input
- Cliquer sur une tache → l'assigner a l'agent (spawn/send)

#### 4.3 Inbox d'idees

**Le workflow qui change tout :**

1. N'importe ou dans l'app : `Cmd+I` (ou bouton)
2. Modal overlay → textarea focus automatique
3. Taper l'idee → Enter
4. L'idee tombe dans l'Inbox global
5. Plus tard : drag vers un projet, ou cliquer "> Task" pour convertir

**Depuis le CLI aussi :**

```bash
# Capturer une idee sans ouvrir le navigateur
agent-hq idea "Ajouter dark mode a JobScout"

# Lister les idees
agent-hq ideas
```

#### 4.4 Auth : reutilisation de Claude Code

Pas de page de login. Pas de cle API. Pas de compte a creer.

```
$ agent-hq

  Auth Claude Code detectee : Pro (thomas.mebarki@protonmail.com)
  Modeles disponibles : Sonnet 4.6, Opus 4.6, Haiku 4.5
```

Si Claude Code n'est pas authentifie :

```
$ agent-hq

  Claude Code n'est pas authentifie.
  Lancez 'claude login' d'abord, puis relancez agent-hq.
```

**Implementation :** Le SDK detecte automatiquement l'auth existante.
Aucun code d'auth a ecrire dans Agent HQ.

### Phase 2 — V1.1 (mois 2-4)

| Feature | Description | Complexite |
|---------|-------------|------------|
| Animations agents (Framer Motion avancees) | Personnages avec etats visuels distincts | Moyenne |
| Historique complet des sessions | Naviguer dans les conversations passees + sessions CLI | Faible |
| Multi-agent par projet | 2-3 agents sur le meme projet (worktrees git) | Moyenne |
| Triage d'idees par LLM | L'IA categorise et suggere un projet pour chaque idee | Faible |
| Stats/analytics | Cout par projet, temps passe, taches completees | Moyenne |
| Dark mode | Theme sombre (preference dev) | Faible |
| CLI complet | `agent-hq task add "..."`, `agent-hq status`, etc. | Moyenne |
| Notifications desktop | Agent termine, erreur, besoin d'input (systeme natif) | Faible |
| Sessions CLI importees | Voir/reprendre les sessions lancees depuis le terminal | Faible |

### Phase 3 — Mature (mois 5-12)

| Feature | Description | Complexite |
|---------|-------------|------------|
| Vue "game-like" (Pixi.js/Canvas) | Personnages pixel art, animations riches | Haute |
| Bot Telegram | Capturer des idees + recevoir notifications depuis le tel | Moyenne |
| Voice-to-text ideas | Dicter une idee depuis le mobile (via tunnel) | Moyenne |
| Multi-provider (OpenAI Codex, Gemini) | Supporter d'autres agents que Claude | Haute |
| Templates de projets | "Nouveau SaaS Next.js", "Extension Chrome", etc. | Faible |
| Git integration avancee | Voir commits/branches de l'agent, diff viewer, review PRs | Moyenne |
| Agent workflows | Enchainer des taches automatiquement (pipeline) | Haute |
| Sync cloud optionnel | Synchroniser idees/taches entre machines (Supabase) | Moyenne |
| Plugin system | Extensions communautaires (MCP servers custom) | Haute |

---

## 5. Tunnel : details techniques

### 5.1 Pourquoi Cloudflare Tunnel

| Solution | Gratuit | Fiable | Rapide | Custom domain |
|----------|---------|--------|--------|---------------|
| **Cloudflare Tunnel (cloudflared)** | Oui | Tres | Tres | Oui (payant) |
| ngrok | Freemium (limites) | Oui | Oui | Payant |
| bore | Oui (self-hosted) | Variable | Oui | Non |
| localtunnel | Oui | Instable | Moyen | Non |

**Recommandation : Cloudflare Tunnel** — gratuit, fiable, rapide, et Thomas utilise
deja Cloudflare pour ses DNS. Possibilite de custom domain plus tard.

### 5.2 Securite du tunnel

```
┌─────────────────────────────────────────────────┐
│                 Requete entrante                  │
│  (depuis telephone via tunnel)                   │
└─────────────────────┬───────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────┐
│  1. HTTPS (Cloudflare gere le TLS)              │
│  2. Token d'acces verifie (header ou cookie)    │
│  3. Rate limiting (max 100 req/min)             │
│  4. Seul le serveur web est expose              │
│     (pas de filesystem, pas de shell)           │
│  5. Content Security Policy strict              │
└─────────────────────────────────────────────────┘
```

Les commandes agent (spawn, chat, assign task) sont protegees par le token.
Un attaquant sans le token ne voit rien.

### 5.3 Experience mobile via tunnel

Le tunnel expose exactement le meme UI que localhost. La difference :

| Action | Localhost | Tunnel (mobile) |
|--------|-----------|-----------------|
| Voir le dashboard | Oui | Oui |
| Voir les agents travailler | Oui | Oui (SSE fonctionne) |
| Capturer une idee | Oui | Oui |
| Lancer un agent | Oui | Oui (l'agent tourne en local) |
| Chatter avec un agent | Oui | Oui |
| Voir l'output live | Oui | Oui |
| Editer les fichiers | Non (c'est l'agent) | Non (c'est l'agent) |

**En clair : depuis le telephone, tu peux faire 100% de ce que tu fais depuis le PC.**
La seule condition : que la machine locale soit allumee et `agent-hq` tourne.

---

## 6. Stack technique confirmee

```
RUNTIME
├── Node.js (v22+)
├── TypeScript 5.2+ (pour await using)
└── Package npm global : agent-hq

FRONTEND (embarque dans le package)
├── Next.js 15 (App Router) — build statique embarque
├── React 19
├── Tailwind CSS 4
├── Framer Motion (animations)
├── dnd-kit (drag & drop)
└── Recharts (graphiques de progression)

BACKEND (embarque dans le package)
├── Next.js API Routes (serveur local)
├── @anthropic-ai/claude-agent-sdk (orchestration agents)
├── better-sqlite3 (DB locale)
├── drizzle-orm (typage)
└── cloudflared (tunnel, binaire embarque ou prerequis)

ZERO SERVICES EXTERNES REQUIS
├── Pas de Supabase (SQLite local)
├── Pas de Redis (Map en memoire)
├── Pas de Stripe (free/open-source d'abord)
├── Pas de Sentry (logs locaux)
└── Pas de Docker (npm global)
```

**Pourquoi cette simplicite :**
- `npm install -g agent-hq && agent-hq` → pret en 10 secondes
- Aucun compte a creer, aucun service a configurer
- Fonctionne hors ligne (sauf pour les agents Claude evidemment)

---

## 7. Monetisation revisee (local-first)

### Modele open-source + premium

L'outil de base est **gratuit et open-source**. La monetisation vient des
fonctionnalites avancees et du cloud sync.

| Tier | Prix | Fonctionnalites |
|------|------|-----------------|
| **Free (OSS)** | $0 | Dashboard, agents, idees, tunnel, CLI. Tout le core. |
| **Pro** | ~$10/mois | Cloud sync (idees/taches entre machines), bot Telegram, notifications push, backup auto, custom tunnel domain |
| **Team** | ~$25/mois/user | Partage de projets, dashboard d'equipe, analytics avances |

**Pourquoi open-source d'abord :**
1. Distribution virale (GitHub stars, forks, contributions)
2. Confiance (le code tourne en local sur leur machine — ils veulent voir le code)
3. Feedback communautaire rapide
4. Le premium vient naturellement quand le free est bon

### Projections revenus (revisees)

| Phase | Periode | GitHub stars | Pro users | MRR |
|-------|---------|-------------|-----------|-----|
| Launch OSS | Mois 1-3 | 500-2k | 20-50 | 200-500$ |
| Croissance | Mois 4-8 | 2k-8k | 100-300 | 1 000-3 000$ |
| Croisiere | Mois 9-18 | 8k-20k | 500-1 500 | 5 000-15 000$ |

---

## 8. Cout de l'infrastructure

| Composant | Cout | Notes |
|-----------|------|-------|
| npm registry | $0 | Publication gratuite |
| GitHub (code + issues) | $0 | Open source |
| Cloudflare Tunnel | $0 | Gratuit pour les tunnels rapides |
| Claude API | $0 pour nous | Auth locale du user (Pro/Max) |
| Cloud sync (Supabase, Pro users) | $25/mois | Seulement si des users Pro |
| **Total demarrage** | **$0/mois** | |

---

## 9. Naming

| Nom | Vibe | Disponibilite |
|-----|------|---------------|
| **Agent HQ** | Quartier general, professionnel | agenthq.dev ? |
| **Hive** | Ruche, collectif, organique | Pris (hive.com) |
| **The Forge** | Atelier, creation, craft | theforge.dev ? |
| **Workbench** | Etabli, concret, dev | workbench.dev ? |
| **CodeOps** | Operations, dashboard | codeops.dev ? |

Suggestion : verifier la dispo des domaines avant de fixer le nom.

---

## 10. Go-to-Market

### Audience primaire
- Developpeurs qui utilisent Claude Code quotidiennement
- Multi-projet (freelance, side projects, open source)
- Communautes : X (#ClaudeCode), Reddit (r/ClaudeAI, r/ClaudeDev), Discord Anthropic

### Lancement (open-source first)
1. **Build in public** sur X — screenshots, demo GIFs chaque semaine
2. **GitHub launch** — README soigne, GIF anime, stars
3. **Reddit + Hacker News** — "Show HN: I built a visual dashboard for my Claude Code agents"
4. **Product Hunt** — video demo avec l'atelier anime
5. **Beta Pro** — formulaire pour early adopters du tier payant

### Contenu viral naturel
- GIFs de l'atelier avec des agents qui travaillent = partage organique
- "Mon agent a termine le refactoring pendant que je faisais la cuisine" = storytelling
- Video demo de 30 sec sur X = hook immediat
- README GitHub avec preview visuelle = stars

---

## 11. MVP detaille (5-6 semaines)

### Semaine 1 : Fondations
- [ ] Setup projet (Node.js + TypeScript + Next.js embarque)
- [ ] CLI : `agent-hq` lance le serveur + ouvre le navigateur
- [ ] Scanner de projets (detection repos git)
- [ ] SQLite schema + drizzle-orm
- [ ] API REST de base (CRUD projets, taches, idees)

### Semaine 2 : Agent Orchestrator
- [ ] Integration Claude Agent SDK V2
- [ ] Spawn agent sur un projet (createSession + send)
- [ ] Stream output agent → SSE → frontend
- [ ] Resume session existante
- [ ] Discovery des sessions Claude Code passees (listSessions)

### Semaine 3 : Frontend — Dashboard
- [ ] Vue Atelier (cartes projets + statut agents)
- [ ] Vue Projet (kanban taches + panel agent avec output live)
- [ ] Chat avec agent (input → send → stream response)
- [ ] Framer Motion : transitions d'etat des agents

### Semaine 4 : Inbox + CLI
- [ ] Inbox d'idees (Cmd+I capture, drag vers projet, conversion en tache)
- [ ] CLI : `agent-hq idea "..."`, `agent-hq status`
- [ ] Assign tache a agent (clic ou drag)

### Semaine 5 : Tunnel + Polish
- [ ] Integration Cloudflare Tunnel (`agent-hq --tunnel`)
- [ ] Auth token pour acces tunnel
- [ ] Responsive design (mobile via tunnel)
- [ ] Dark mode
- [ ] Notifications desktop (agent termine/erreur)

### Semaine 6 : Launch
- [ ] Landing page / README avec GIF demo
- [ ] `npm publish` (package global)
- [ ] Post X + Reddit + HN
- [ ] Feedback loop avec les premiers utilisateurs

### MVP delivre :
- `npm install -g agent-hq && agent-hq` → dashboard operationnel
- Detection auto des projets git locaux
- Lancer un agent sur une tache (spawn + stream output)
- Chat avec un agent (resume session)
- Inbox d'idees avec capture rapide (web + CLI)
- Sessions Claude Code existantes visibles et reprenables
- Tunnel securise pour acces mobile
- Zero compte a creer, zero service externe

---

## 12. Verdict final

### Pourquoi local-first + tunnel est l'architecture optimale

| Critere | Cloud SaaS | Local-first + tunnel |
|---------|-----------|---------------------|
| Cout pour l'utilisateur | Cle API en plus ($50+/mois) | $0 (abo existant) |
| Friction d'onboarding | Creer compte + entrer cle API | `npm install -g && agent-hq` |
| Acces aux fichiers | Clone distant du repo | Acces direct, instantane |
| Vie privee | Code sur notre serveur | Tout reste local |
| Acces mobile | Natif | Via tunnel (meme UX) |
| Cout infra pour nous | Serveurs ($100+/mois) | $0 au demarrage |
| Open-source possible | Difficile (le serveur est le produit) | Naturel (tout tourne en local) |
| Distribution | Marketing + SEO | npm + GitHub stars + bouche-a-oreille |

### Le pitch en une phrase

> **"Le cockpit visuel pour vos agents Claude — installez, lancez, pilotez. Depuis votre PC ou votre telephone."**

---

*Exploration approfondie — 28 fevrier 2026*
