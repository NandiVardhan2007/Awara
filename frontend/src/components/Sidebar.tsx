"use client";

import React from "react";
import {
  Bot,
  Brain,
  CalendarCheck,
  Image as ImageIcon,
  KeyRound,
  MessageSquare,
  Mic,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";

export type NavTab =
  | "overview"
  | "chats"
  | "leads"
  | "appointments"
  | "catalog"
  | "memory"
  | "persona"
  | "whitelist"
  | "keys"
  | "sandbox";

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  showroomName,
  personaName,
  wahaStatus,
  whitelistEnabled,
  whitelistCount,
  autoSync,
  onToggleAutoSync,
  onManualSync,
}: {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  showroomName?: string;
  personaName?: string;
  wahaStatus?: string;
  whitelistEnabled: boolean;
  whitelistCount: number;
  autoSync: boolean;
  onToggleAutoSync: () => void;
  onManualSync: () => void;
}) {
  const navGroups: NavGroup[] = [
    {
      title: "Concierge",
      items: [
        { id: "overview", label: "Atelier Overview", icon: QrCode },
        { id: "chats", label: "Live Inbox", icon: MessageSquare },
        { id: "leads", label: "Leads CRM", icon: Users },
        { id: "appointments", label: "Appointments", icon: CalendarCheck },
      ],
    },
    {
      title: "Studio & Catalog",
      items: [
        { id: "catalog", label: "Visual Catalog", icon: ImageIcon },
        { id: "persona", label: "Persona Studio", icon: Sparkles },
        { id: "sandbox", label: "Voice Sandbox", icon: Mic },
      ],
    },
    {
      title: "Intelligence & Access",
      items: [
        { id: "memory", label: "RAG · CAG · MAG", icon: Brain },
        {
          id: "whitelist",
          label: "Whitelist Gate",
          icon: ShieldCheck,
          badge: whitelistEnabled ? `${whitelistCount}` : "OFF",
        },
        { id: "keys", label: "AI Quota & Keys", icon: KeyRound },
      ],
    },
  ];

  const wahaOnline = wahaStatus === "WORKING";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-sidebar)] text-stone-100 select-none">
      {/* Brand Monogram */}
      <div className="px-5 pt-6 pb-5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A2620] to-[#1C1A16] border border-[#D4A24C]/35 flex items-center justify-center shadow-inner shrink-0">
            <Bot className="w-5 h-5 text-[var(--accent-gold)]" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-semibold tracking-tight text-white truncate">
              Awara <span className="text-[var(--accent-gold)]">AI</span>
            </p>
            <p className="text-[11px] text-stone-400 truncate">
              {showroomName || "Atelier Concierge"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Primary sidebar navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile();
                    }}
                    className={`cursor-pointer group w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
                      active
                        ? "bg-white/12 text-white shadow-sm border border-white/10"
                        : "text-stone-300 hover:text-white hover:bg-white/5 border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          active
                            ? "text-[var(--accent-gold)]"
                            : "text-stone-400 group-hover:text-stone-200"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>

                    {item.badge !== undefined && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                          whitelistEnabled
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                            : "bg-amber-500/20 text-amber-300 border border-amber-400/30"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Status & Sync Controls */}
      <div className="p-4 border-t border-white/10 space-y-3 bg-black/20">
        <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-400">WhatsApp Gateway</span>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium ${
                wahaOnline ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wahaOnline ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {wahaStatus || "OFFLINE"}
            </span>
          </div>
          {personaName && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-400">Active Persona</span>
              <span className="text-[var(--accent-gold)] font-medium">{personaName}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoSync}
            className={`cursor-pointer flex-1 min-h-[38px] px-3 rounded-xl border text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
              autoSync
                ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
                : "bg-white/5 border-white/10 text-stone-300 hover:bg-white/10"
            }`}
          >
            {autoSync ? "Live Sync: ON" : "Live Sync: OFF"}
          </button>
          <button
            type="button"
            onClick={onManualSync}
            aria-label="Sync now"
            title="Sync now"
            className="cursor-pointer min-h-[38px] px-3 rounded-xl bg-white/5 border border-white/10 text-stone-200 hover:bg-white/15 transition flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 border-r border-[var(--border-subtle)]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
