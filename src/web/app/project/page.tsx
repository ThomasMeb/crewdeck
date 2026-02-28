"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { apiFetch } from "../../hooks/useApi";
import { useAgentEvents, type AgentEvent } from "../../hooks/useAgentEvents";

interface Project {
  id: string;
  name: string;
  path: string;
  description: string | null;
  color: string;
}

interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  status: string;
  priority: number;
}

interface Agent {
  id: string;
  projectId: string;
  status: string;
  model: string;
  sessionId: string | null;
}

export default function ProjectPage() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setProjectId(params.get("id"));
  }, []);

  useEffect(() => {
    if (!projectId) return;
    Promise.all([
      apiFetch<Project>(`/projects/${projectId}`),
      apiFetch<Task[]>(`/tasks?projectId=${projectId}`),
      apiFetch<Agent[]>(`/agents?projectId=${projectId}`),
    ])
      .then(([p, t, agents]) => {
        setProject(p);
        setTasks(t);
        const active = agents.find((a) => a.status !== "stopped");
        setAgent(active ?? null);
      })
      .finally(() => setLoading(false));
  }, [projectId]);

  if (!projectId || loading || !project) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col gap-4">
      {/* Project header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <a href="/" className="text-gray-500 hover:text-white transition-colors">
            ← Atelier
          </a>
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: project.color }} />
          <h2 className="text-2xl font-bold">{project.name}</h2>
        </div>
        <div className="flex gap-2">
          {!agent && <SpawnButton projectId={projectId} onSpawned={setAgent} />}
          {agent && agent.status !== "stopped" && (
            <StopButton agentId={agent.id} onStopped={() => setAgent(null)} />
          )}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
        {/* Left: Tasks */}
        <div className="lg:col-span-1 flex flex-col gap-3">
          <TaskPanel
            projectId={projectId}
            tasks={tasks}
            setTasks={setTasks}
            agentId={agent?.id}
          />
        </div>

        {/* Right: Agent panel */}
        <div className="lg:col-span-2 flex flex-col min-h-0">
          <AgentPanel agentId={agent?.id} />
        </div>
      </div>
    </div>
  );
}

function TaskPanel({
  projectId,
  tasks,
  setTasks,
  agentId,
}: {
  projectId: string;
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  agentId?: string;
}) {
  const [newTask, setNewTask] = useState("");

  const addTask = async () => {
    if (!newTask.trim()) return;
    const task = await apiFetch<Task>("/tasks", {
      method: "POST",
      body: JSON.stringify({ projectId, title: newTask }),
    });
    setTasks((prev) => [...prev, task]);
    setNewTask("");
  };

  const assignToAgent = async (task: Task) => {
    if (!agentId) return;
    await apiFetch(`/agents/${agentId}/task`, {
      method: "POST",
      body: JSON.stringify({ instruction: `Task: ${task.title}\n\n${task.description || ""}` }),
    });
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: "in_progress" } : t)),
    );
  };

  const columns = {
    pending: tasks.filter((t) => t.status === "pending"),
    in_progress: tasks.filter((t) => t.status === "in_progress"),
    done: tasks.filter((t) => t.status === "done"),
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Tâches</h3>

      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Nouvelle tâche..."
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addTask()}
          className="flex-1 px-3 py-1.5 text-sm rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          onClick={addTask}
          disabled={!newTask.trim()}
          className="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
        >
          +
        </button>
      </div>

      {(["pending", "in_progress", "done"] as const).map((status) => (
        <div key={status} className="space-y-1">
          <div className="text-xs font-medium text-gray-500 uppercase">
            {status === "pending" ? "A faire" : status === "in_progress" ? "En cours" : "Fait"}{" "}
            ({columns[status].length})
          </div>
          {columns[status].map((task) => (
            <div
              key={task.id}
              className="p-2 rounded-lg bg-gray-800 border border-gray-700 text-sm flex items-center justify-between group"
            >
              <span className="text-gray-200 truncate">{task.title}</span>
              {agentId && task.status === "pending" && (
                <button
                  onClick={() => assignToAgent(task)}
                  className="text-xs text-indigo-400 hover:text-indigo-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ml-2"
                >
                  → Agent
                </button>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function AgentPanel({ agentId }: { agentId?: string }) {
  const [chatInput, setChatInput] = useState("");
  const outputRef = useRef<HTMLDivElement>(null);

  const { events, connected } = useAgentEvents({ agentId });

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [events]);

  const sendChat = async () => {
    if (!agentId || !chatInput.trim()) return;
    await apiFetch(`/agents/${agentId}/chat`, {
      method: "POST",
      body: JSON.stringify({ message: chatInput }),
    });
    setChatInput("");
  };

  if (!agentId) {
    return (
      <div className="flex items-center justify-center h-full rounded-xl border border-gray-800 bg-gray-900">
        <div className="text-center text-gray-500">
          <div className="text-4xl mb-3">🤖</div>
          <p>Aucun agent actif</p>
          <p className="text-xs mt-1">Lancez un agent pour voir son activité ici</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full rounded-xl border border-gray-800 bg-gray-900 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-300">Agent Output</span>
          {connected && (
            <span className="flex items-center gap-1 text-xs text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          )}
        </div>
        <span className="text-xs text-gray-500 font-mono">{agentId}</span>
      </div>

      <div ref={outputRef} className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs">
        {events.length === 0 ? (
          <div className="text-gray-600 text-center py-8">En attente d'events...</div>
        ) : (
          events.map((event, i) => <EventLine key={i} event={event} />)
        )}
      </div>

      <div className="border-t border-gray-800 p-3">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Message à l'agent..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendChat()}
            className="flex-1 px-3 py-2 text-sm rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            onClick={sendChat}
            disabled={!chatInput.trim()}
            className="px-4 py-2 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
          >
            Envoyer
          </button>
        </div>
      </div>
    </div>
  );
}

function EventLine({ event }: { event: AgentEvent }) {
  const data = event.data as Record<string, unknown>;
  const time = new Date(event.timestamp).toLocaleTimeString("fr-FR");

  const colors: Record<string, string> = {
    assistant: "text-green-400",
    tool_use: "text-yellow-400",
    result: "text-blue-400",
    error: "text-red-400",
    status: "text-gray-500",
    system: "text-gray-600",
    spawned: "text-indigo-400",
    done: "text-gray-400",
  };

  const color = colors[event.type] ?? "text-gray-500";

  let content = "";
  switch (event.type) {
    case "assistant":
      content = String(data.text ?? "");
      break;
    case "tool_use":
      content = `→ ${data.name}(${JSON.stringify(data.input).slice(0, 80)}...)`;
      break;
    case "result":
      content = `✓ ${data.subtype} (${data.num_turns} turns, $${Number(data.total_cost_usd ?? 0).toFixed(4)})`;
      break;
    case "error":
      content = `✗ ${data.error}`;
      break;
    case "status":
      content = `[${data.status}]`;
      break;
    default:
      content = JSON.stringify(data).slice(0, 100);
  }

  return (
    <div className={`flex gap-2 ${color}`}>
      <span className="text-gray-600 shrink-0">{time}</span>
      <span className="text-gray-600 shrink-0 w-16 text-right">{event.type}</span>
      <span className="break-all">{content}</span>
    </div>
  );
}

function SpawnButton({ projectId, onSpawned }: { projectId: string; onSpawned: (a: Agent) => void }) {
  const [spawning, setSpawning] = useState(false);

  const spawn = async () => {
    setSpawning(true);
    try {
      const agent = await apiFetch<Agent>("/agents/spawn", {
        method: "POST",
        body: JSON.stringify({ projectId }),
      });
      onSpawned(agent);
    } finally {
      setSpawning(false);
    }
  };

  return (
    <button
      onClick={spawn}
      disabled={spawning}
      className="px-4 py-2 text-sm rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
    >
      {spawning ? "Lancement..." : "Lancer Agent"}
    </button>
  );
}

function StopButton({ agentId, onStopped }: { agentId: string; onStopped: () => void }) {
  const stop = async () => {
    await apiFetch(`/agents/${agentId}/stop`, { method: "POST" });
    onStopped();
  };

  return (
    <button
      onClick={stop}
      className="px-4 py-2 text-sm rounded-lg bg-red-600/20 text-red-400 hover:bg-red-600/30 border border-red-500/20 transition-colors"
    >
      Stop Agent
    </button>
  );
}
