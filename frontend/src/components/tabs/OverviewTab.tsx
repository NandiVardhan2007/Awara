import React from "react";
import {
  Building2,
  CalendarCheck,
  Globe,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  PhoneCall,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import type { BusinessProfile, CatalogItem, KeyPool, OverviewData } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  KpiCard,
} from "@/components/ui";

export type OverviewNavigateTab =
  | "sandbox"
  | "catalog"
  | "chats"
  | "leads"
  | "appointments"
  | "memory"
  | "whitelist"
  | "keys";

export function OverviewTab({
  overview,
  businesses,
  activeBizId,
  catalogItems,
  keys,
  qr,
  onNavigate,
  onSelectLightbox,
  onSwitchBusiness,
  onStartWaha,
}: {
  overview: OverviewData | null;
  businesses: BusinessProfile[];
  activeBizId: string;
  catalogItems: CatalogItem[];
  keys: KeyPool[];
  qr: string | null;
  onNavigate: (tab: OverviewNavigateTab) => void;
  onSelectLightbox: (item: CatalogItem) => void;
  onSwitchBusiness: (bizId: string) => void;
  onStartWaha: () => void;
}) {
  return (
    <div className="space-y-8">
      <Card className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brass" className="font-mono uppercase tracking-wider">
              {overview?.active_business?.established ? `Est. ${overview.active_business.established}` : "AI Concierge"}
            </Badge>
            <Badge tone="neutral">
              <Globe className="w-3.5 h-3.5 text-[var(--accent-brass)]" />
              <span>Telugu · Hindi · English</span>
            </Badge>
          </div>

          <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[var(--text-primary)] leading-tight tracking-tight">
            {overview?.active_business?.name || "Demo Design Studio"}
          </h2>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-[65ch]">
            {overview?.active_business?.tagline ||
              "Custom curtains, roller blinds, modular kitchens & bespoke furnishings."}{" "}
            <strong className="text-[var(--text-primary)] font-semibold">
              {overview?.active_business?.persona_name || "Maya"}
            </strong>{" "}
            replies to Telugu, Hindi, and English WhatsApp voice notes, captures lead details,
            shares catalog photos, and remembers past customer preferences.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button variant="primary" onClick={() => onNavigate("sandbox")}>
              <Mic className="w-4 h-4 text-[var(--accent-gold)]" />
              <span>Open Voice Sandbox</span>
            </Button>
            <Button variant="secondary" onClick={() => onNavigate("catalog")}>
              <ImageIcon className="w-4 h-4 text-[var(--accent-brass)]" />
              <span>Browse Visual Catalog</span>
            </Button>
            <Button variant="secondary" onClick={() => onNavigate("whitelist")}>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>
                Whitelist Gate ({overview?.whitelist_enabled ? `${overview?.whitelist_count ?? 0} allowed` : "Open"})
              </span>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          {catalogItems.length > 0 ? (
            catalogItems.slice(0, 4).map((item) => (
              <button
                key={item.filename}
                onClick={() => onSelectLightbox(item)}
                className="cursor-pointer group aspect-[4/3] rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)]"
                title={item.title}
              >
                <img
                  src={`${API_BASE}${item.url}`}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </button>
            ))
          ) : (
            <div className="col-span-2 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-8 text-center space-y-2">
              <ImageIcon className="w-6 h-6 text-[var(--accent-brass)] mx-auto" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No catalog photos loaded yet
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Start the backend or generate room concepts in Visual Catalog.
              </p>
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <KpiCard
          label="Conversations"
          value={overview?.total_chats ?? 0}
          subtext="Active WhatsApp threads"
          icon={MessageSquare}
          onClick={() => onNavigate("chats")}
        />
        <KpiCard
          label="Captured Leads"
          value={overview?.total_leads ?? 0}
          subtext="Inquiries logged from chats"
          icon={Users}
          onClick={() => onNavigate("leads")}
        />
        <KpiCard
          label="Upcoming Visits"
          value={overview?.upcoming_appointments ?? 0}
          subtext={`${overview?.qualified_leads ?? 0} qualified leads`}
          icon={CalendarCheck}
          accentTone="brass"
          onClick={() => onNavigate("appointments")}
        />
        <KpiCard
          label="Tokens Saved (CAG)"
          value={(overview?.memory_stats?.cag_tokens_saved ?? 0).toLocaleString()}
          subtext={`${overview?.memory_stats?.rag_documents ?? 0} RAG docs · ${overview?.memory_stats?.mag_memories ?? 0} MAG facts`}
          icon={Zap}
          accentTone="emerald"
          onClick={() => onNavigate("memory")}
        />
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle>AI &amp; Voice Provider Quota</CardTitle>
            <CardDescription>
              Remaining capacity and key rotation across your connected providers.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            onClick={() => onNavigate("keys")}
            className="text-xs text-[var(--accent-brass)]"
          >
            Manage Keys →
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {keys.map((pool) => {
              const isEmpty = pool.total_keys === 0;
              const isHealthy = pool.remaining_pct > 25;
              return (
                <div
                  key={pool.provider}
                  className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                      {pool.provider}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                      {pool.available_keys}/{pool.total_keys}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isEmpty
                          ? "bg-stone-300"
                          : isHealthy
                          ? "bg-[var(--bg-ink)]"
                          : "bg-amber-600"
                      }`}
                      style={{ width: `${isEmpty ? 0 : pool.remaining_pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                    <span>{isEmpty ? "No keys" : `${pool.remaining_pct}%`}</span>
                    <span>{(pool.total_remaining || 0).toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[var(--accent-brass)]" />
              <CardTitle>Active Showroom Profile</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {businesses.map((b) => {
              const selected = activeBizId === b.id;
              return (
                <label
                  key={b.id}
                  className={`cursor-pointer block p-4 rounded-xl border transition-all duration-200 ${
                    selected
                      ? "border-[var(--bg-ink)] bg-[var(--bg-subtle)] shadow-sm"
                      : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="biz"
                        checked={selected}
                        onChange={() => onSwitchBusiness(b.id)}
                        className="w-4 h-4 accent-[var(--bg-ink)]"
                      />
                      <span className="font-semibold text-sm text-[var(--text-primary)]">
                        {b.name}
                      </span>
                    </div>
                    <Badge tone={selected ? "brass" : "neutral"}>
                      {b.persona_name || b.owner}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-2 pl-7">{b.address}</p>
                  <p className="text-xs font-mono text-[var(--text-secondary)] mt-1 pl-7">
                    {b.phone}
                  </p>
                </label>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <PhoneCall className="w-5 h-5 text-[var(--accent-brass)]" />
              <CardTitle>WhatsApp Gateway (WAHA)</CardTitle>
            </div>
            <Button variant="primary" onClick={onStartWaha} className="min-h-[36px] text-xs">
              Start / Refresh QR
            </Button>
          </CardHeader>
          <CardContent>
            {overview?.waha_status === "WORKING" ? (
              <div className="p-6 bg-emerald-50/80 border border-emerald-200 rounded-xl space-y-2">
                <p className="text-sm font-semibold text-emerald-900">WhatsApp Session Active</p>
                <p className="text-xs text-emerald-800">
                  Connected as <strong>{overview?.waha_me?.pushName || "WhatsApp"}</strong> (
                  <span className="font-mono">
                    {overview?.waha_me?.id?.split("@")[0] || "active"}
                  </span>
                  )
                </p>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Text, voice notes, and catalog photos in Telugu, Hindi, and English route
                  automatically.
                </p>
              </div>
            ) : qr ? (
              <div className="flex flex-col items-center p-6 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl gap-4">
                <img
                  src={qr}
                  alt="WhatsApp QR Code"
                  className="w-52 h-52 object-contain rounded-xl bg-white p-2 border border-[var(--border-subtle)]"
                />
                <p className="text-xs text-[var(--text-secondary)]">
                  Scan with WhatsApp Linked Devices, then click Sync.
                </p>
              </div>
            ) : (
              <div className="p-6 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-xl text-sm text-[var(--text-secondary)] leading-relaxed">
                Start WAHA with{" "}
                <code className="font-mono text-xs bg-white px-2 py-0.5 rounded border border-[var(--border-subtle)]">
                  cd waha && yarn start:prod
                </code>
                , then click{" "}
                <strong className="text-[var(--text-primary)]">Start / Refresh QR</strong>.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
