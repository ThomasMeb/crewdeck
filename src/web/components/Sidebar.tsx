"use client";

import { useState } from "react";

export function Sidebar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden fixed top-3 left-3 z-50 p-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Overlay */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:relative z-40 w-64 h-full bg-gray-900 border-r border-gray-800 flex flex-col shrink-0 transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 border-b border-gray-800 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Crew<span className="text-indigo-400">Deck</span>
            </h1>
            <p className="text-xs text-gray-500 mt-1">Agent Dashboard</p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="lg:hidden text-gray-500 hover:text-white"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          <SidebarLink href="/" label="Atelier" icon="⊞" />
          <SidebarLink href="/ideas" label="Ideas Inbox" icon="💡" />
        </nav>

        <div className="p-3 border-t border-gray-800">
          <a
            href="/ideas"
            className="block w-full px-3 py-2 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-500 transition-colors text-white font-medium text-center"
          >
            + Nouvelle idée
          </a>
        </div>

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
    </>
  );
}

function SidebarLink({ href, label, icon }: { href: string; label: string; icon: string }) {
  const isActive = typeof window !== "undefined" && window.location.pathname === href;

  return (
    <a
      href={href}
      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
        isActive
          ? "bg-gray-800 text-white"
          : "text-gray-400 hover:text-white hover:bg-gray-800/50"
      }`}
    >
      <span className="text-base">{icon}</span>
      {label}
    </a>
  );
}
