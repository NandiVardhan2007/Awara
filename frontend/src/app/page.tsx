"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Menu, ShieldCheck, Smartphone, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { API_BASE, api } from "@/lib/api";
import type {
  Appointment,
  BusinessProfile,
  CagEntry,
  CatalogItem,
  ChatSummary,
  KeyPool,
  Lead,
  Lesson,
  MagFact,
  OverviewData,
  RagDocument,
  WhitelistEntry,
} from "@/lib/types";
import { Badge, Button } from "@/components/ui";
import { Sidebar, type NavTab } from "@/components/Sidebar";
import { OverviewTab } from "@/components/tabs/OverviewTab";
import { ChatsTab } from "@/components/tabs/ChatsTab";
import { LeadsTab } from "@/components/tabs/LeadsTab";
import { AppointmentsTab } from "@/components/tabs/AppointmentsTab";
import { CatalogTab } from "@/components/tabs/CatalogTab";
import { MemoryTab } from "@/components/tabs/MemoryTab";
import { PersonaTab } from "@/components/tabs/PersonaTab";
import { WhitelistTab } from "@/components/tabs/WhitelistTab";
import { KeysTab } from "@/components/tabs/KeysTab";
import { SandboxTab } from "@/components/tabs/SandboxTab";

const TAB_META: Record<NavTab, { title: string; subtitle: string }> = {
  overview: {
    title: "Atelier Overview",
    subtitle: "Showroom status, WhatsApp gateway, and live telemetry",
  },
  chats: {
    title: "Live Inbox",
    subtitle: "Multilingual WhatsApp conversations and human takeover",
  },
  leads: {
    title: "Leads CRM",
    subtitle: "Captured customer inquiries, stages, and Google Sheets sync",
  },
  appointments: {
    title: "Appointments",
    subtitle: "Site measurement and showroom visit schedule",
  },
  catalog: {
    title: "Visual Catalog",
    subtitle: "Gemini Vision room analyzer and curated showroom designs",
  },
  memory: {
    title: "RAG · CAG · MAG",
    subtitle: "Knowledge documents, semantic reply cache, and customer facts",
  },
  persona: {
    title: "Persona Studio",
    subtitle: "Concierge identity, tone, hours, and pricing guidance",
  },
  whitelist: {
    title: "Whitelist Gate",
    subtitle: "Control which phone numbers receive automated AI replies",
  },
  keys: {
    title: "AI Quota & Keys",
    subtitle: "Provider key rotation pools and remaining capacity",
  },
  sandbox: {
    title: "Voice Sandbox",
    subtitle: "Test Telugu, Hindi, and English replies with voice synthesis",
  },
};

export default function AdminDashboard() {
  const [tab, setTab] = useState<NavTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [activeBizId, setActiveBizId] = useState<string>("demo_studio");
  const [qr, setQr] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [keys, setKeys] = useState<KeyPool[]>([]);
  const [ragDocs, setRagDocs] = useState<RagDocument[]>([]);
  const [cagEntries, setCagEntries] = useState<CagEntry[]>([]);
  const [magFacts, setMagFacts] = useState<MagFact[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [whitelistEnabled, setWhitelistEnabled] = useState(true);
  const [whitelistNumbers, setWhitelistNumbers] = useState<WhitelistEntry[]>([]);
  const [sheetsUrl, setSheetsUrl] = useState("");
  const [lightboxItem, setLightboxItem] = useState<CatalogItem | null>(null);
  const [mobilePair, setMobilePair] = useState<{
    url: string;
    provider: string;
    qr_payload: string;
  } | null>(null);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);
  const [mobileConnecting, setMobileConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const isLoadingRef = useRef(false);
  const sheetsInitializedRef = useRef(false);

  const handleConnectMobile = async () => {
    setMobileModalOpen(true);
    setMobileConnecting(true);
    setMobilePair(null);
    try {
      const res = await api.connectMobile();
      setMobilePair(res);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to start mobile tunnel");
    } finally {
      setMobileConnecting(false);
    }
  };

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const loadAll = useCallback(async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    try {
      const results = await Promise.allSettled([
        api.getOverview(),
        api.getBusinesses(),
        api.getChats(),
        api.getLeads(),
        api.getKeys(),
        api.getRagDocs(),
        api.getCagEntries(),
        api.getMagFacts(),
        api.getCatalog(),
        api.getAppointments(),
        api.getLessons(),
        api.getSheetsConfig(),
        api.getWhitelist(),
      ]);

      const [
        ovRes,
        bizRes,
        chatRes,
        leadRes,
        keyRes,
        ragRes,
        cagRes,
        magRes,
        catRes,
        apptRes,
        lesRes,
        shRes,
        wlRes,
      ] = results;

      if (ovRes.status === "fulfilled") {
        setOverview(ovRes.value);
        setConnectionError(null);
      } else {
        const msg = ovRes.reason instanceof Error ? ovRes.reason.message : "Backend unreachable";
        setConnectionError(msg);
      }
      if (bizRes.status === "fulfilled") {
        setBusinesses(bizRes.value.profiles || []);
        setActiveBizId(bizRes.value.active_id || "demo_studio");
      }
      if (chatRes.status === "fulfilled") setChats(chatRes.value);
      if (leadRes.status === "fulfilled") setLeads(leadRes.value);
      if (keyRes.status === "fulfilled") setKeys(keyRes.value);
      if (ragRes.status === "fulfilled") setRagDocs(ragRes.value);
      if (cagRes.status === "fulfilled") setCagEntries(cagRes.value);
      if (magRes.status === "fulfilled") setMagFacts(magRes.value);
      if (catRes.status === "fulfilled") setCatalogItems(catRes.value);
      if (apptRes.status === "fulfilled") setAppointments(apptRes.value);
      if (lesRes.status === "fulfilled") setLessons(lesRes.value);
      if (shRes.status === "fulfilled" && !sheetsInitializedRef.current) {
        sheetsInitializedRef.current = true;
        setSheetsUrl(shRes.value.webhook_url || "");
      }
      if (wlRes.status === "fulfilled") {
        setWhitelistEnabled(wlRes.value.enabled);
        setWhitelistNumbers(wlRes.value.numbers || []);
      }
    } finally {
      isLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!autoSync) return;
    const id = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        loadAll();
      }
    }, 10000);
    return () => clearInterval(id);
  }, [autoSync, loadAll]);

  const handleStartWaha = async () => {
    try {
      await api.startWaha();
      const data = await api.getWahaQr();
      setQr(data.qr || null);
      await loadAll();
      notify("WAHA session refreshed");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to start WAHA session");
    }
  };

  const handleSwitchBusiness = async (bizId: string) => {
    try {
      await api.setActiveBusiness(bizId);
      setActiveBizId(bizId);
      const chosen = businesses.find((b) => b.id === bizId);
      await loadAll();
      notify(`Switched active showroom to ${chosen?.name || bizId}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to switch showroom");
    }
  };

  const currentMeta = TAB_META[tab];

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[var(--bg-ink)] text-white text-sm font-medium shadow-2xl border border-[var(--accent-gold)]/40"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {mobileModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setMobileModalOpen(false)}
        >
          <div
            className="bg-[var(--bg-surface)] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[var(--border-subtle)] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--accent-brass)]">
                  Android Owner App Pairing
                </span>
                <h3 className="font-display font-semibold text-xl text-[var(--text-primary)]">
                  Connect to Mobile
                </h3>
              </div>
              <Button
                variant="ghost"
                onClick={() => setMobileModalOpen(false)}
                aria-label="Close mobile pairing"
                className="px-2"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {mobileConnecting ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-10 h-10 border-2 border-[var(--accent-brass)] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm text-[var(--text-secondary)]">
                  Starting public tunnel &amp; generating QR code...
                </p>
              </div>
            ) : mobilePair ? (
              <div className="space-y-4 text-center">
                <div className="inline-block p-4 bg-white rounded-2xl border border-[var(--border-subtle)] shadow-sm">
                  <QRCodeSVG value={mobilePair.qr_payload} size={210} level="M" />
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Open the <strong>Awara</strong> Android app → tap{" "}
                  <strong>Scan QR Code</strong> in Settings (or on the Atelier banner) to connect automatically.
                </p>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-left">
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase text-[var(--accent-brass)]">
                      {mobilePair.provider} tunnel
                    </p>
                    <p className="text-xs font-mono text-[var(--text-primary)] truncate">
                      {mobilePair.url}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      navigator.clipboard?.writeText(mobilePair.url);
                      notify("Backend URL copied");
                    }}
                    className="min-h-[34px] px-2.5 text-xs shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-rose-700">
                Could not start tunnel. Check that ngrok or cloudflared is available.
              </p>
            )}
          </div>
        </div>
      )}

      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="bg-[var(--bg-surface)] rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-[var(--border-subtle)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
              <div className="space-y-1">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--accent-brass)]">
                  {lightboxItem.business_id}
                </span>
                <h3 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                  {lightboxItem.title}
                </h3>
              </div>
              <Button
                variant="ghost"
                onClick={() => setLightboxItem(null)}
                aria-label="Close preview"
                className="px-2"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="bg-[var(--bg-subtle)] max-h-[72vh] overflow-hidden flex items-center justify-center p-4">
              <img
                src={`${API_BASE}${lightboxItem.url}`}
                alt={lightboxItem.title}
                className="w-full h-auto max-h-[68vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Left Sidebar Navigation */}
      <Sidebar
        activeTab={tab}
        onSelectTab={setTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        showroomName={overview?.active_business?.name}
        personaName={overview?.active_business?.persona_name}
        wahaStatus={overview?.waha_status}
        whitelistEnabled={whitelistEnabled}
        whitelistCount={whitelistNumbers.length}
        autoSync={autoSync}
        onToggleAutoSync={() => setAutoSync((v) => !v)}
        onManualSync={() => {
          loadAll();
          notify("Synced latest data");
        }}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Translucent Context Header */}
        <header className="sticky top-0 z-30 bg-[var(--bg-surface-glass)] backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden cursor-pointer w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight truncate">
                  {currentMeta.title}
                </h1>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  {currentMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="primary"
                onClick={handleConnectMobile}
                className="min-h-[36px] px-3.5 text-xs"
              >
                <Smartphone className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                <span>Connect to Mobile</span>
              </Button>

              <button
                type="button"
                onClick={() => setTab("whitelist")}
                className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] rounded-full"
                title="Configure Whitelist Gate"
              >
                <Badge tone={whitelistEnabled ? "emerald" : "amber"} className="min-h-[34px]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {whitelistEnabled
                      ? `Whitelist: ${whitelistNumbers.length}`
                      : "Whitelist: OFF"}
                  </span>
                </Badge>
              </button>

              {businesses.length > 0 && (
                <select
                  aria-label="Active showroom"
                  value={activeBizId}
                  onChange={(e) => handleSwitchBusiness(e.target.value)}
                  className="cursor-pointer min-h-[36px] px-3 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)]"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-8">
          {connectionError && (
            <div className="mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-sm text-[var(--text-primary)]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  Backend connection issue ({connectionError}). Make sure FastAPI is running on{" "}
                  <code className="font-mono text-xs">{API_BASE}</code>.
                </span>
              </div>
              <Button variant="secondary" onClick={loadAll} className="shrink-0">
                Retry
              </Button>
            </div>
          )}
          <div key={tab} className="animate-panel-enter">
            {tab === "overview" && (
              <OverviewTab
                overview={overview}
                businesses={businesses}
                activeBizId={activeBizId}
                catalogItems={catalogItems}
                keys={keys}
                qr={qr}
                onNavigate={setTab}
                onSelectLightbox={setLightboxItem}
                onSwitchBusiness={handleSwitchBusiness}
                onStartWaha={handleStartWaha}
              />
            )}
            {tab === "chats" && <ChatsTab chats={chats} onRefresh={loadAll} notify={notify} />}
            {tab === "leads" && (
              <LeadsTab
                leads={leads}
                sheetsUrl={sheetsUrl}
                onSheetsUrlChange={setSheetsUrl}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
            {tab === "appointments" && (
              <AppointmentsTab
                appointments={appointments}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
            {tab === "catalog" && (
              <CatalogTab
                catalogItems={catalogItems}
                onSelectLightbox={setLightboxItem}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
            {tab === "memory" && (
              <MemoryTab
                activeBizId={activeBizId}
                ragDocs={ragDocs}
                cagEntries={cagEntries}
                cagHits={overview?.memory_stats?.cag_hits ?? 0}
                magFacts={magFacts}
                lessons={lessons}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
            {tab === "persona" && (
              <PersonaTab
                activeBizId={activeBizId}
                activeBusiness={overview?.active_business}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
            {tab === "whitelist" && (
              <WhitelistTab
                enabled={whitelistEnabled}
                numbers={whitelistNumbers}
                onRefresh={loadAll}
                notify={notify}
              />
            )}
            {tab === "keys" && <KeysTab keys={keys} onRefresh={loadAll} notify={notify} />}
            {tab === "sandbox" && <SandboxTab onRefresh={loadAll} notify={notify} />}
          </div>
        </main>
      </div>
    </div>
  );
}
