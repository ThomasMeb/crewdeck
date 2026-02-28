import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrewDeck",
  description: "Visual dashboard to manage your Claude Code agents",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-gray-950 text-gray-100 antialiased min-h-screen">
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto p-6">{children}</main>
        </div>
      </body>
    </html>
  );
}

function Sidebar() {
  return (
    <aside className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col shrink-0">
      {/* Logo */}
      <div className="p-4 border-b border-gray-800">
        <h1 className="text-xl font-bold tracking-tight">
          Crew<span className="text-indigo-400">Deck</span>
        </h1>
        <p className="text-xs text-gray-500 mt-1">Agent Dashboard</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        <SidebarLink href="/" icon="grid" label="Atelier" active />
        <SidebarLink href="/ideas" icon="lightbulb" label="Ideas Inbox" />
      </nav>

      {/* Quick capture */}
      <div className="p-3 border-t border-gray-800">
        <button className="w-full px-3 py-2 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 transition-colors text-white font-medium">
          + Nouvelle idée
        </button>
      </div>

      {/* Status bar */}
      <div className="p-3 border-t border-gray-800 text-xs text-gray-500">
        <div className="flex items-center justify-between">
          <span>Local</span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Connecté
          </span>
        </div>
      </div>
    </aside>
  );
}

function SidebarLink({
  href,
  icon,
  label,
  active = false,
}: {
  href: string;
  icon: string;
  label: string;
  active?: boolean;
}) {
  const icons: Record<string, string> = {
    grid: "⊞",
    lightbulb: "💡",
  };

  return (
    <a
      href={href}
      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
        active
          ? "bg-gray-800 text-white"
          : "text-gray-400 hover:text-white hover:bg-gray-800/50"
      }`}
    >
      <span className="text-base">{icons[icon] ?? "•"}</span>
      {label}
    </a>
  );
}
