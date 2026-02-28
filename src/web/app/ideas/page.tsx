"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { apiFetch } from "../../hooks/useApi";

interface Idea {
  id: string;
  projectId: string | null;
  content: string;
  tags: string | null;
  createdAt: string;
}

interface Project {
  id: string;
  name: string;
  color: string;
}

interface Task {
  id: string;
  title: string;
  projectId: string;
  status: string;
}

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [newIdea, setNewIdea] = useState("");
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<Idea[]>("/ideas"),
      apiFetch<Project[]>("/projects"),
    ])
      .then(([i, p]) => {
        setIdeas(i);
        setProjects(p);
      })
      .finally(() => setLoading(false));
  }, []);

  // Cmd+I global shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "i") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const addIdea = async () => {
    if (!newIdea.trim()) return;
    try {
      const idea = await apiFetch<Idea>("/ideas", {
        method: "POST",
        body: JSON.stringify({ content: newIdea }),
      });
      setIdeas((prev) => [idea, ...prev]);
      setNewIdea("");
    } catch {
      // TODO: toast
    }
  };

  const deleteIdea = async (id: string) => {
    try {
      await apiFetch(`/ideas/${id}`, { method: "DELETE" });
      setIdeas((prev) => prev.filter((i) => i.id !== id));
    } catch {
      // TODO: toast
    }
  };

  const convertToTask = async (idea: Idea, projectId: string) => {
    try {
      await apiFetch<Task>(`/ideas/${idea.id}/to-task`, {
        method: "POST",
        body: JSON.stringify({ projectId }),
      });
      setIdeas((prev) => prev.filter((i) => i.id !== idea.id));
    } catch {
      // TODO: toast
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold">Ideas Inbox</h2>
        <p className="text-gray-500 text-sm mt-1">
          Capturez vos idées avant qu&apos;elles ne s&apos;envolent ·{" "}
          <kbd className="px-1.5 py-0.5 text-xs bg-gray-800 border border-gray-700 rounded">
            Ctrl+I
          </kbd>
        </p>
      </div>

      {/* Quick capture */}
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          placeholder="Une idée ? Notez-la ici..."
          value={newIdea}
          onChange={(e) => setNewIdea(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addIdea()}
          className="flex-1 px-4 py-2.5 rounded-lg bg-gray-900 border border-gray-700 text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          onClick={addIdea}
          disabled={!newIdea.trim()}
          className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors disabled:opacity-50"
        >
          Capturer
        </button>
      </div>

      {/* Ideas list */}
      {ideas.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <div className="text-4xl mb-3">💡</div>
          <p>Aucune idée pour l&apos;instant. Commencez à capturer !</p>
        </div>
      ) : (
        <motion.div className="space-y-2" initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.03 } } }}>
          <AnimatePresence>
            {ideas.map((idea) => (
              <motion.div
                key={idea.id}
                variants={{ hidden: { opacity: 0, x: -10 }, visible: { opacity: 1, x: 0 } }}
                exit={{ opacity: 0, x: 10, height: 0 }}
                transition={{ duration: 0.15 }}
              >
                <IdeaCard
                  idea={idea}
                  projects={projects}
                  onDelete={() => deleteIdea(idea.id)}
                  onConvert={(projectId) => convertToTask(idea, projectId)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}

function IdeaCard({
  idea,
  projects,
  onDelete,
  onConvert,
}: {
  idea: Idea;
  projects: Project[];
  onDelete: () => void;
  onConvert: (projectId: string) => void;
}) {
  const [showConvert, setShowConvert] = useState(false);

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-900 border border-gray-800 hover:border-gray-700 transition-colors group">
      <div className="flex-1">
        <p className="text-sm text-gray-200">{idea.content}</p>
        <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500">
          <span>{new Date(idea.createdAt).toLocaleDateString("fr-FR")}</span>
          {idea.tags && (
            <>
              <span>·</span>
              {JSON.parse(idea.tags).map((tag: string) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded bg-gray-800 text-gray-400"
                >
                  {tag}
                </span>
              ))}
            </>
          )}
        </div>

        {/* Convert to task */}
        {showConvert && (
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500">→ Tâche dans :</span>
            {projects.map((p) => (
              <button
                key={p.id}
                onClick={() => onConvert(p.id)}
                className="flex items-center gap-1.5 px-2 py-1 text-xs rounded-md bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                {p.name}
              </button>
            ))}
            {projects.length === 0 && (
              <span className="text-xs text-gray-600">Aucun projet</span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          onClick={() => setShowConvert(!showConvert)}
          className="text-xs text-indigo-400 hover:text-indigo-300 px-1.5 py-0.5"
          title="Convertir en tâche"
        >
          → Tâche
        </button>
        <button
          onClick={onDelete}
          className="text-gray-600 hover:text-red-400 text-sm px-1"
          title="Supprimer"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
