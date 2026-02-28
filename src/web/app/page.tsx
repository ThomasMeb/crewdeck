"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiFetch } from "../hooks/useApi";

interface Project {
  id: string;
  name: string;
  path: string;
  description: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
}

interface Agent {
  id: string;
  projectId: string;
  status: "idle" | "busy" | "stopped" | "error";
  model: string;
}

export default function AtelierPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<Project[]>("/projects"),
      apiFetch<Agent[]>("/agents"),
    ])
      .then(([p, a]) => {
        setProjects(p);
        setAgents(a);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Atelier</h2>
          <p className="text-gray-500 text-sm mt-1">
            {projects.length} projet{projects.length !== 1 ? "s" : ""} ·{" "}
            {agents.filter((a) => a.status === "busy").length} agent
            {agents.filter((a) => a.status === "busy").length !== 1 ? "s" : ""} actif
            {agents.filter((a) => a.status === "busy").length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <ScanButton onScanned={(p) => setProjects((prev) => [...prev, ...p])} />
          <AddProjectButton onAdded={(p) => setProjects((prev) => [...prev, p])} />
        </div>
      </div>

      {/* Project grid */}
      {projects.length === 0 ? (
        <EmptyState />
      ) : (
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.05 } },
          }}
        >
          <AnimatePresence>
            {projects.map((project) => (
              <motion.div
                key={project.id}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0 },
                }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
              >
                <ProjectCard
                  project={project}
                  agent={agents.find((a) => a.projectId === project.id && a.status !== "stopped")}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

function ProjectCard({ project, agent }: { project: Project; agent?: Agent }) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900 p-4 hover:border-gray-700 transition-colors">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: project.color }}
          />
          <h3 className="font-semibold text-white">{project.name}</h3>
        </div>
        {agent && <AgentBadge status={agent.status} />}
      </div>

      {project.description && (
        <p className="text-sm text-gray-400 mt-2 line-clamp-2">{project.description}</p>
      )}

      <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
        <span className="truncate max-w-[180px]">{project.path}</span>
        <a
          href={`/project?id=${project.id}`}
          className="text-indigo-400 hover:text-indigo-300 font-medium"
        >
          Ouvrir →
        </a>
      </div>
    </div>
  );
}

function AgentBadge({ status }: { status: Agent["status"] }) {
  const styles = {
    idle: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    busy: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    stopped: "bg-gray-500/10 text-gray-400 border-gray-500/20",
    error: "bg-red-500/10 text-red-400 border-red-500/20",
  };

  const labels = {
    idle: "Idle",
    busy: "Working...",
    stopped: "Stopped",
    error: "Error",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full border ${styles[status]}`}
    >
      {status === "busy" && (
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
      )}
      {labels[status]}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="text-6xl mb-4">🚀</div>
      <h3 className="text-xl font-semibold text-white mb-2">Aucun projet</h3>
      <p className="text-gray-400 max-w-md">
        Scannez un répertoire pour détecter vos projets git, ou ajoutez-en un manuellement.
      </p>
    </div>
  );
}

function ScanButton({ onScanned }: { onScanned: (projects: Project[]) => void }) {
  const [scanning, setScanning] = useState(false);

  const scan = async () => {
    setScanning(true);
    try {
      const found = await apiFetch<{ name: string; path: string }[]>("/projects/scan", {
        method: "POST",
        body: JSON.stringify({ baseDir: "." }),
      });

      const created: Project[] = [];
      for (const f of found) {
        try {
          const p = await apiFetch<Project>("/projects", {
            method: "POST",
            body: JSON.stringify({ name: f.name, path: f.path }),
          });
          created.push(p);
        } catch {
          // skip duplicates or invalid projects
        }
      }
      onScanned(created);
    } finally {
      setScanning(false);
    }
  };

  return (
    <button
      onClick={scan}
      disabled={scanning}
      className="px-3 py-1.5 text-sm rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 transition-colors disabled:opacity-50"
    >
      {scanning ? "Scan..." : "Scanner"}
    </button>
  );
}

function AddProjectButton({ onAdded }: { onAdded: (project: Project) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [path, setPath] = useState("");

  const submit = async () => {
    if (!name || !path) return;
    try {
      const project = await apiFetch<Project>("/projects", {
        method: "POST",
        body: JSON.stringify({ name, path }),
      });
      onAdded(project);
      setName("");
      setPath("");
      setOpen(false);
    } catch {
      // TODO: show error toast
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
      >
        + Projet
      </button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-md space-y-4">
        <h3 className="text-lg font-semibold">Nouveau projet</h3>
        <input
          type="text"
          placeholder="Nom du projet"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
        />
        <input
          type="text"
          placeholder="Chemin du repo (/home/user/project)"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={() => setOpen(false)}
            className="px-3 py-1.5 text-sm rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800"
          >
            Annuler
          </button>
          <button
            onClick={submit}
            className="px-3 py-1.5 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            Créer
          </button>
        </div>
      </div>
    </div>
  );
}
