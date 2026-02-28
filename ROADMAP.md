# CrewDeck — Roadmap MVP

> L'equipage sur le pont de commandement.
> Dashboard visuel local-first pour piloter vos agents Claude.
> 28 fevrier 2026

---

## 0. Decisions prealables

### Nom : CrewDeck

- npm : `crewdeck` (disponible)
- CLI : `npx crewdeck` ou `crewdeck` (apres install global)
- Repo : `github.com/ThomasMeb/crewdeck`
- Domaine : a verifier (crewdeck.dev)

### Stack confirmee

| Couche | Techno | Raison |
|--------|--------|--------|
| Runtime | Node.js 22+ | Agent SDK est TypeScript, LTS |
| Language | TypeScript 5.2+ | `await using` pour sessions SDK |
| Frontend | Next.js 15 (App Router) | SSR landing + CSR app, embarque |
| UI | React 19 + Tailwind 4 + Framer Motion | Rapide, anime, responsive |
| Drag & drop | dnd-kit | Leger, accessible, React 19 compatible |
| DB | better-sqlite3 + drizzle-orm | Local, zero config, type-safe |
| Agents | @anthropic-ai/claude-agent-sdk | SDK officiel, V2 preview |
| Tunnel | cloudflared (npm) | Auto-install binaire, API typee |
| Charts | Recharts | Progression, couts |
| Package | tsup (build) + npm (distribution) | Simple, rapide |

---

## 1. Problemes anticipes et solutions

### P1 — SDK overhead de ~12 secondes par session

**Probleme :** Chaque appel a `createSession()` / `query()` spawne un nouveau
processus Node.js qui initialise Claude Code. Ca prend ~12 secondes.
L'utilisateur clique "Lancer l'agent" et attend 12 sec avant de voir quoi que ce soit.

**Impact :** UX degradee, impression de lenteur.

**Solutions :**
1. **UX : indicateur de progression** — animation "Agent en preparation..."
   avec etapes visibles (Initialisation → Connexion → Pret)
2. **Pre-warm des sessions** — au demarrage de CrewDeck, pre-creer 1-2 sessions
   idle en arriere-plan. Quand l'utilisateur lance un agent, on reutilise
   une session pre-warmee (quasi-instantane)
3. **Pool de sessions** — maintenir un pool de N sessions pretes. Quand une
   est consommee, en creer une nouvelle en background
4. **Accepter le delai** — 12 sec pour lancer un agent qui va travailler
   15-60 min, c'est acceptable. Le vrai probleme serait du latence sur le chat,
   mais `session.send()` sur une session existante est instantane

**Decision :** Solution 1 (UX) pour le MVP. Solution 2-3 en V1.1 si le feedback
confirme que c'est un probleme.

---

### P2 — Concurrence entre agents sur le meme projet

**Probleme :** Si 2 agents editent le meme fichier dans le meme repo,
les ecritures se marchent dessus. Claude Code n'est pas concu pour la concurrence.

**Impact :** Corruption de fichiers, conflits git, perte de travail.

**Solutions :**
1. **MVP : 1 agent par projet** — la regle la plus simple. Un projet = un agent.
   Si l'agent est occupe, la tache est en file d'attente
2. **V1.1 : git worktrees** — chaque agent travaille dans un worktree separe.
   Pas de conflits de fichiers. Merge via git
3. **V1.1 : separation par scope** — assigner des repertoires differents a chaque
   agent (agent 1 = frontend, agent 2 = backend). Verifier qu'il n'y a pas
   de chevauchement

**Decision :** Solution 1 pour le MVP (1 agent actif par projet). File d'attente
pour les taches. Solution 2 (worktrees) en V1.1.

---

### P3 — Le SDK V2 est "unstable preview"

**Probleme :** L'API V2 (`unstable_v2_createSession`, `unstable_v2_resumeSession`)
peut changer sans preavis. Les imports commencent par `unstable_`.

**Impact :** Breaking changes possibles a chaque mise a jour du SDK.

**Solutions :**
1. **Abstraction** — creer une couche `AgentProvider` qui encapsule le SDK.
   Si l'API change, on modifie un seul fichier
2. **Pin la version du SDK** — `"@anthropic-ai/claude-agent-sdk": "1.x.x"`
   dans package.json. Ne pas auto-update
3. **Fallback V1** — garder un adaptateur V1 (`query()`) en cas de regression V2
4. **Suivre les releases** — watch le repo GitHub pour les breaking changes

**Decision :** Solutions 1 + 2. Abstraction obligatoire + version pinnee.

```typescript
// src/providers/agent-provider.ts
// Interface stable — l'implementation peut changer

interface AgentProvider {
  createSession(config: SessionConfig): Promise<AgentSession>;
  resumeSession(sessionId: string, config: SessionConfig): Promise<AgentSession>;
  listSessions(dir: string): Promise<SessionInfo[]>;
}

interface AgentSession {
  id: string;
  send(message: string): Promise<void>;
  stream(): AsyncGenerator<AgentEvent>;
  close(): void;
}

// Adaptateur Claude SDK V2
class ClaudeV2Provider implements AgentProvider { ... }

// Adaptateur Claude SDK V1 (fallback)
class ClaudeV1Provider implements AgentProvider { ... }

// Futur : OpenAI Codex, Gemini, etc.
class OpenAIProvider implements AgentProvider { ... }
```

---

### P4 — Gestion des permissions agent

**Probleme :** Le SDK supporte `permissionMode: "acceptEdits"` (auto-accept
les edits) ou `"bypassPermissions"` (tout accepter). Mais l'utilisateur
veut peut-etre valider certaines actions dangereuses (push, delete, install).

**Impact :** L'agent peut faire des choses non desirees sans demander.

**Solutions :**
1. **MVP : acceptEdits par defaut** — l'agent peut lire/ecrire des fichiers
   sans demander. Les commandes bash dangereuses (push, rm, install) sont
   bloquees par le sandboxing Claude Code natif
2. **V1.1 : notification "needs approval"** — quand l'agent veut faire une
   action dangereuse, l'UI affiche une notification et attend la validation
3. **V1.1 : liste blanche/noire par projet** — configurer quels outils
   sont autorises par projet

**Decision :** Solution 1 pour le MVP. Le sandboxing natif de Claude Code
protege deja contre les actions destructrices.

---

### P5 — Taille du package npm

**Probleme :** Next.js build + SQLite binaire + cloudflared binaire = potentiellement
un package tres lourd (100+ Mo).

**Impact :** Installation lente, dissuasive.

**Solutions :**
1. **Separer le frontend** — builder le frontend en statique (export), servir
   avec un serveur HTTP leger (fastify ou hono) au lieu d'un serveur Next.js complet
2. **SQLite : better-sqlite3** est un binaire natif (~5 Mo). Acceptable
3. **cloudflared : telecharger au premier `--tunnel`** — pas embarque dans le package,
   telecharge a la demande (le package npm `cloudflared` fait deja ca)
4. **Lazy loading** — ne charger les dependances lourdes que quand necessaire

**Decision :**
- Frontend : Next.js `output: 'export'` (statique) + serveur Hono/Fastify leger
- SQLite : embarque (5 Mo, acceptable)
- cloudflared : telecharge au premier usage (le package npm le gere)
- Cible : < 30 Mo pour l'install

**Alternative a evaluer :** utiliser Hono + htmx/React SPA au lieu de Next.js
pour reduire la taille. Mais Next.js est maitrise → on garde pour le MVP.

---

### P6 — SQLite et acces concurrent (multi-tab / tunnel)

**Probleme :** Si l'utilisateur ouvre CrewDeck dans 2 tabs (ou localhost + tunnel),
deux connexions ecrivent dans le meme fichier SQLite.

**Impact :** "database is locked" errors.

**Solutions :**
1. **WAL mode** — `PRAGMA journal_mode=WAL` permet des lectures concurrentes
   et reduit les conflits d'ecriture
2. **Un seul process backend** — le serveur HTTP est unique. Les 2 tabs
   se connectent au meme serveur. Pas de double ecriture directe
3. **Mutex sur les ecritures critiques** — serialiser les ecritures dans
   l'orchestrateur

**Decision :** Solution 1 + 2. WAL mode + un seul process serveur.
Pas de probleme en pratique car les tabs sont des clients du meme serveur.

---

### P7 — La machine s'eteint / process tue

**Probleme :** Si l'utilisateur eteint son PC ou tue le process CrewDeck,
les agents en cours sont interrompus. Les sessions SDK sont perdues ?

**Impact :** Perte de travail, sessions orphelines.

**Solutions :**
1. **Les sessions SDK sont persistees par Claude Code** — les session IDs
   sont stockes dans le filesystem Claude Code. Au redemarrage, on peut
   `resumeSession()` avec le meme ID
2. **Sauvegarder l'etat dans SQLite** — a chaque changement d'etat,
   persister (agent_id, session_id, task_id, status) dans la DB.
   Au redemarrage, restaurer l'etat depuis la DB
3. **Graceful shutdown** — intercepter SIGINT/SIGTERM, fermer proprement
   les sessions, sauvegarder l'etat
4. **UX : "Agents interrompus"** — au redemarrage, afficher quels agents
   etaient en cours et proposer de reprendre

**Decision :** Solutions 1 + 2 + 3. La persistance est double (SDK + SQLite).

---

### P8 — Rate limiting de l'API Claude (abo Pro/Max)

**Probleme :** Les abos Pro ($20) et Max ($100) ont des limites de requetes.
Si l'utilisateur lance 3 agents en parallele, il peut atteindre les limites.

**Impact :** Agents bloques avec des erreurs 429 (rate limit).

**Solutions :**
1. **MVP : 1 agent actif a la fois** — evite le probleme
2. **V1.1 : queue avec backoff** — si rate limit, mettre l'agent en pause
   et reessayer apres un delai. Afficher "Agent en pause (limite API)"
3. **V1.1 : afficher l'usage restant** — si le SDK expose les headers
   `x-ratelimit-*`, les afficher dans l'UI
4. **Information** — documenter clairement que les limites dependent de
   l'abonnement Claude de l'utilisateur

**Decision :** Solution 1 pour le MVP (1 agent actif). Solution 2 en V1.1
quand on supporte le multi-agent.

---

### P9 — Pas de compte utilisateur (local-first)

**Probleme :** Pas de systeme d'auth classique (email/password). Comment gerer
le tier Pro (cloud sync) plus tard ? Comment identifier l'utilisateur pour
le tunnel ?

**Impact :** Pas de blocage MVP. A prevoir pour la monetisation.

**Solutions :**
1. **MVP : pas d'auth** — une seule instance, un seul utilisateur, local
2. **Tunnel : token genere localement** — pas besoin de compte
3. **Pro (futur) : GitHub OAuth** — s'identifier avec GitHub pour activer
   le cloud sync. Simple, gratuit (Supabase Auth)
4. **License key** — pour le tier Pro, generer une license key apres paiement
   (Stripe Checkout → webhook → envoie la cle par email)

**Decision :** Solution 1 pour le MVP. Solution 3 quand on lance le tier Pro.

---

### P10 — Le SDK n'expose pas les events de "thinking"

**Probleme :** Pour l'animation "Thinking" (bulle de pensee), il faudrait
savoir quand l'agent reflechit vs quand il agit. Le SDK stream des messages
`assistant` et `tool_use`, mais le thinking est interne.

**Impact :** L'animation "Thinking" ne se declenchera pas au bon moment.

**Solutions :**
1. **Heuristique** — entre un `tool_result` et le prochain `assistant` ou
   `tool_use`, l'agent reflechit. Declencher l'animation dans ce gap
2. **Timer** — si pas de message pendant > 2 sec, passer en "Thinking"
3. **`includePartialMessages: true`** — l'option SDK qui stream les messages
   partiels. Pourrait exposer les etapes de reflexion

**Decision :** Solutions 1 + 2. Heuristique basee sur les gaps de messages.

---

## 2. Roadmap MVP (6 semaines)

### Semaine 0 : Setup (1 jour)

```
[ ] Creer le repo github.com/ThomasMeb/crewdeck
[ ] Init projet : TypeScript + tsup + package.json (bin: "crewdeck")
[ ] Structure des repertoires :
    crewdeck/
    ├── src/
    │   ├── cli.ts              # Point d'entree CLI
    │   ├── server/             # Serveur HTTP (Hono ou Fastify)
    │   │   ├── index.ts
    │   │   ├── routes/         # API REST + SSE
    │   │   └── middleware/     # Auth tunnel, CORS
    │   ├── core/               # Logique metier
    │   │   ├── orchestrator.ts # Gestion des agents
    │   │   ├── scanner.ts      # Detection des projets
    │   │   ├── tunnel.ts       # Gestion du tunnel
    │   │   └── providers/      # Abstraction SDK
    │   │       ├── types.ts    # Interface AgentProvider
    │   │       └── claude-v2.ts# Adaptateur Claude SDK V2
    │   ├── db/                 # SQLite + drizzle schema
    │   │   ├── schema.ts
    │   │   ├── migrations/
    │   │   └── index.ts
    │   └── web/                # Frontend Next.js (ou React SPA)
    │       ├── app/
    │       ├── components/
    │       └── hooks/
    ├── package.json
    ├── tsconfig.json
    ├── tsup.config.ts
    ├── CLAUDE.md               # Instructions pour les agents qui bossent sur le projet
    └── README.md
[ ] Premier commit
```

### Semaine 1 : CLI + Serveur + DB

**Objectif : `crewdeck` lance un serveur local et affiche une page blanche.**

| Tache | Details | Risque |
|-------|---------|--------|
| CLI entry point | `crewdeck` parse les args, lance le serveur, ouvre le navigateur | Faible |
| Serveur HTTP | Hono (leger) servant l'API + le frontend statique | Faible |
| SQLite setup | Schema drizzle, migrations auto au demarrage, WAL mode | Faible |
| Scanner de projets | Detecte les repos git dans le repertoire courant | Faible |
| API CRUD | Routes : GET/POST/PATCH/DELETE pour projects, tasks, ideas | Faible |
| Frontend shell | Page blanche React avec layout de base (sidebar + main) | Faible |

**Livrable :** `crewdeck` ouvre le navigateur, affiche les projets detectes.

### Semaine 2 : Agent Orchestrator

**Objectif : lancer un agent sur un projet et voir son output en direct.**

| Tache | Details | Risque |
|-------|---------|--------|
| AgentProvider abstraction | Interface + adaptateur Claude V2 | Faible |
| createSession | Spawn un agent sur un repo local avec system prompt | MOYEN — ~12s overhead |
| session.send + stream | Envoyer une tache, streamer l'output | Faible |
| SSE endpoint | `/api/events` stream les agent_events vers le frontend | Faible |
| useAgentEvents hook | Hook React qui ecoute le SSE et met a jour l'etat | Faible |
| Assign task to agent | POST `/api/agents/:id/tasks` → spawn + send | Faible |
| Chat with agent | POST `/api/agents/:id/chat` → send sur session existante | Faible |
| Resume session | Reprendre une session par ID (SDK resumeSession) | Faible |
| Discover past sessions | listSessions() pour un projet → afficher dans l'UI | Faible |
| Persist agent state | Sauvegarder session_id, status, task_id dans SQLite | Faible |

**Risque principal :** l'overhead de 12s sur createSession. Mitigation : animation
de chargement claire + pre-warm en background si possible.

**Livrable :** cliquer sur un projet → lancer un agent → voir l'output streamer.

### Semaine 3 : Frontend — Dashboard

**Objectif : les 2 vues principales (Atelier + Projet) sont fonctionnelles.**

| Tache | Details | Risque |
|-------|---------|--------|
| Vue Atelier | Grille de projets, statut agent, compteur taches | Faible |
| Carte projet | Composant avec nom, agent status, tache en cours, progress | Faible |
| Vue Projet | Kanban (3 colonnes) + panel agent (output + chat) | Moyen |
| Kanban drag & drop | dnd-kit : drag tache entre colonnes | Moyen |
| Panel agent | Output live (SSE), statut, cout, chat input | Faible |
| Framer Motion basics | Transitions d'etat des cartes agent | Faible |
| Layout responsive | Mobile-first (pour tunnel mobile) | Moyen |

**Risque principal :** le drag & drop avec dnd-kit peut etre penible a configurer
correctement. Mitigation : commencer sans drag (juste des boutons pour changer
le statut des taches), ajouter le drag en polish.

**Livrable :** dashboard navigable avec projets, taches, et output agent live.

### Semaine 4 : Inbox d'idees + CLI

**Objectif : capturer des idees depuis l'UI et le terminal.**

| Tache | Details | Risque |
|-------|---------|--------|
| Composant IdeaCapture | Modal Cmd+I, textarea, submit | Faible |
| Inbox panel | Liste des idees avec actions (→ Task, → Projet, archive) | Faible |
| Conversion idee → tache | Choisir un projet, generer un titre, creer la tache | Faible |
| CLI : `crewdeck idea "..."` | Ajouter une idee depuis le terminal (insert SQLite) | Faible |
| CLI : `crewdeck status` | Afficher le statut des projets/agents dans le terminal | Faible |
| CLI : `crewdeck tasks` | Lister les taches par projet | Faible |

**Livrable :** capture d'idees fonctionnelle, CLI basique.

### Semaine 5 : Tunnel + Auth + Polish

**Objectif : accessible depuis le telephone.**

| Tache | Details | Risque |
|-------|---------|--------|
| Integration cloudflared | npm `cloudflared`, Tunnel.quick(), afficher l'URL | Moyen |
| Token d'acces tunnel | Generer token, middleware d'auth, cookie session | Faible |
| QR code | Afficher un QR code dans le terminal pour le telephone | Faible |
| `crewdeck --tunnel` | Flag CLI pour activer le tunnel | Faible |
| `crewdeck --daemon` | Tourner en arriere-plan (detach process) | Moyen |
| Dark mode | `prefers-color-scheme` + toggle | Faible |
| Notifications desktop | node-notifier quand agent termine/erreur | Faible |
| Graceful shutdown | SIGINT/SIGTERM → sauvegarder etat, fermer sessions | Faible |
| Error handling | Gestion des erreurs SDK, rate limits, network | Moyen |

**Risque principal :** `cloudflared` peut ne pas etre installable sur toutes les
machines (Windows edge cases, ARM Linux). Mitigation : fallback sur localtunnel
ou message d'erreur clair avec instructions d'installation manuelle.

**Livrable :** `crewdeck --tunnel` accessible depuis le telephone.

### Semaine 6 : Landing + Launch

**Objectif : publish npm + premiers utilisateurs.**

| Tache | Details | Risque |
|-------|---------|--------|
| README soigne | GIF demo, installation, features, screenshots | Faible |
| Landing page dans l'app | `/` quand pas de projets = page d'accueil | Faible |
| GIF/video demo | Enregistrer une session complete (30-60 sec) | Faible |
| `npm publish` | Package global, verifier install propre | Moyen |
| Post X | Thread build log + demo | Faible |
| Post Reddit | r/ClaudeAI, r/ClaudeDev, r/programming | Faible |
| Post Hacker News | "Show HN: CrewDeck — visual dashboard for Claude agents" | Faible |
| Feedback loop | Issues GitHub, Discord, DMs | Faible |

**Risque principal :** bugs sur des machines differentes (Windows, Mac, Linux).
Mitigation : tester sur WSL (tu as deja), Mac (si possible), demander aux
premiers beta testers de remonter les bugs.

**Livrable :** CrewDeck v0.1.0 sur npm, premiers utilisateurs.

---

## 3. Definition of Done (MVP)

### Ce qui DOIT marcher

- [ ] `npm install -g crewdeck && crewdeck` → dashboard dans le navigateur
- [ ] Detection auto des repos git dans le repertoire
- [ ] Creer un projet, ajouter des taches
- [ ] Lancer un agent sur une tache → voir l'output en direct
- [ ] Chatter avec un agent (envoyer un message, voir la reponse)
- [ ] Capturer une idee (Cmd+I dans l'app, ou `crewdeck idea "..."`)
- [ ] Convertir une idee en tache
- [ ] Tunnel securise (`crewdeck --tunnel`) → accessible depuis le telephone
- [ ] Reprendre une session precedente (resume)
- [ ] Historique des messages par agent
- [ ] Responsive mobile (via tunnel)
- [ ] Dark mode

### Ce qui peut attendre la V1.1

- Multi-agent par projet (worktrees)
- Animations game-like (Pixi.js)
- Bot Telegram
- Cloud sync
- Stats/analytics detailles
- Triage d'idees par LLM
- Agent workflows (pipeline de taches)
- Pre-warm pool de sessions

---

## 4. Metriques de succes (3 premiers mois)

| Metrique | Mois 1 | Mois 2 | Mois 3 |
|----------|--------|--------|--------|
| GitHub stars | 100 | 500 | 1 500 |
| npm installs/semaine | 50 | 200 | 500 |
| Issues ouvertes | 10 | 30 | 50 |
| Contributors | 1 (Thomas) | 3-5 | 5-10 |
| Users actifs (estime) | 20 | 80 | 200 |

---

## 5. Apres le MVP — Vision V1.x

| Version | Focus | Features cles |
|---------|-------|---------------|
| v0.1 | MVP | Core (dashboard + agents + idees + tunnel) |
| v0.2 | Polish | Animations, dark mode avance, notifications push, stats basiques |
| v0.3 | Multi-agent | Worktrees git, 2-3 agents/projet, queue de taches |
| v0.4 | Intelligence | Triage d'idees par LLM, suggestions de taches |
| v0.5 | Cloud sync | Supabase sync optionnel, tier Pro ($10/mois) |
| v0.6 | Mobile | Bot Telegram, voice-to-text ideas |
| v0.7 | Visuel | Vue game-like (Pixi.js), personnages animes |
| v1.0 | Stable | Multi-provider, plugin system, API publique |

---

*Roadmap CrewDeck — 28 fevrier 2026*
