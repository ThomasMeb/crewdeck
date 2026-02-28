"use client";

import { useEffect, useState } from "react";

interface Idea {
  id: string;
  projectId: string | null;
  content: string;
  tags: string | null;
  createdAt: string;
}

const API = typeof window !== "undefined" ? `${window.location.origin}/api` : "/api";

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [newIdea, setNewIdea] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/ideas`)
      .then((r) => r.json())
      .then(setIdeas)
      .finally(() => setLoading(false));
  }, []);

  const addIdea = async () => {
    if (!newIdea.trim()) return;
    const res = await fetch(`${API}/ideas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newIdea }),
    });
    if (res.ok) {
      const idea = await res.json();
      setIdeas((prev) => [idea, ...prev]);
      setNewIdea("");
    }
  };

  const deleteIdea = async (id: string) => {
    await fetch(`${API}/ideas/${id}`, { method: "DELETE" });
    setIdeas((prev) => prev.filter((i) => i.id !== id));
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
          Capturez vos idées avant qu'elles ne s'envolent
        </p>
      </div>

      {/* Quick capture */}
      <div className="flex gap-2">
        <input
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
          <p>Aucune idée pour l'instant. Commencez à capturer !</p>
        </div>
      ) : (
        <div className="space-y-2">
          {ideas.map((idea) => (
            <div
              key={idea.id}
              className="flex items-start gap-3 p-3 rounded-lg bg-gray-900 border border-gray-800 hover:border-gray-700 transition-colors group"
            >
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
              </div>
              <button
                onClick={() => deleteIdea(idea.id)}
                className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity text-sm"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
