export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-6">
        <h1 className="text-5xl font-bold tracking-tight">
          Crew<span className="text-indigo-400">Deck</span>
        </h1>
        <p className="text-gray-400 text-lg">
          Visual dashboard for your Claude Code agents
        </p>
        <div className="flex gap-4 justify-center">
          <div className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700">
            0 projects
          </div>
          <div className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700">
            0 agents active
          </div>
        </div>
      </div>
    </main>
  );
}
