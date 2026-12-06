import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Database,
  FileText,
  Globe,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  Plug,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { KineticHeading, ScrollReveal } from "./components/ScrollReveal";
import {
  CONFIG_ITEMS,
  GATEWAY_OPTIONS,
  USE_CASES,
  type UseCaseItem,
} from "./data/showcaseData";

const PIPELINE_STEPS = [
  { id: "inbound", label: "WhatsApp / Voice", icon: MessageSquare, detail: "Text, .ogg voice note, or room photo" },
  { id: "gate", label: "Whitelist & Guardrails", icon: ShieldCheck, detail: "JID resolver, injection & media check" },
  { id: "memory", label: "RAG · CAG · MAG", icon: Database, detail: "Catalog retrieval, 0-token cache & memory" },
  { id: "llm", label: "Key-Rotated LLM", icon: Cpu, detail: "Gemini -> Groq -> NVIDIA NIM fallback" },
  { id: "reply", label: "Voice / PDF / Slot", icon: Sparkles, detail: "Same-language audio, PDF quote, or visit" },
];

export default function App() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);
  const [selectedUseCase, setSelectedUseCase] = useState<UseCaseItem>(USE_CASES[0]);
  const [activePipelineIdx, setActivePipelineIdx] = useState(0);
  const [openConfigKey, setOpenConfigKey] = useState<string>("ai-keys");
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [setupTab, setSetupTab] = useState<"quick" | "manual" | "verify">("quick");
  const [playVideo, setPlayVideo] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const y = window.scrollY;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        setScrollY(y);
        setScrollProgress(Math.min(100, Math.max(0, (y / max) * 100)));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setActivePipelineIdx((prev) => (prev + 1) % PIPELINE_STEPS.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCmd(id);
      setTimeout(() => setCopiedCmd(null), 1800);
    } catch {
      // Clipboard API unavailable in non-HTTPS context
    }
  };

  const setupCommands: Record<"quick" | "manual" | "verify", { title: string; code: string }> = {
    quick: {
      title: "Clone, Configure & Launch (Windows One-Click)",
      code: `git clone https://github.com/NandiVardhan2007/Awara.git
cd Awara
copy .env.example .env
# Add at least one GEMINI_API_KEYS or GROQ_API_KEYS in .env
.\\start.bat`,
    },
    manual: {
      title: "Manual Service Startup (Any OS)",
      code: `# 1. FastAPI Backend (:8000)
cd backend
python -m venv .venv
.\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt
.\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# 2. Next.js Admin Studio (:3001)
cd frontend
npm install && npm run dev

# 3. WhatsApp Gateway (open-source WAHA on :3000, or your own Cloud API)
cd waha && node --env-file=.env dist/main`,
    },
    verify: {
      title: "Run Tests & Production Checks",
      code: `# Backend unit & security guardrail tests
cd backend
.\\.venv\\Scripts\\python.exe -m pytest -v

# Frontend TypeScript & Next.js build
cd frontend
npm run build

# Flutter Android tests
cd mobile
flutter test`,
    },
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans overflow-x-hidden">
      {/* Scroll Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-[var(--border-subtle)]/50">
        <div
          className="h-full bg-[var(--accent-brass)] transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Sticky Editorial Navbar */}
      <header
        className={`sticky top-0 z-40 border-b transition-colors duration-300 ${
          scrollY > 24
            ? "bg-[var(--bg-surface-glass)] backdrop-blur-md border-[var(--border-subtle)]"
            : "bg-transparent border-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 group">
            <span className="w-8 h-8 rounded-lg bg-[var(--bg-ink)] text-[var(--accent-gold)] flex items-center justify-center font-display font-semibold text-lg transition-transform duration-200 group-hover:scale-105">
              A
            </span>
            <span className="font-display font-semibold text-lg tracking-tight">Awara</span>
            <span className="hidden sm:inline-block font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-[var(--border-strong)] text-[var(--text-muted)]">
              MIT Open Source
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-secondary)]">
            <a href="#use-cases" className="hover:text-[var(--text-primary)] transition-colors">
              Use Cases
            </a>
            <a href="#architecture" className="hover:text-[var(--text-primary)] transition-colors">
              Architecture
            </a>
            <a href="#whatsapp" className="hover:text-[var(--text-primary)] transition-colors">
              WhatsApp Gateways
            </a>
            <a href="#configure" className="hover:text-[var(--text-primary)] transition-colors">
              Configuration
            </a>
            <a href="#setup" className="hover:text-[var(--text-primary)] transition-colors">
              Setup
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com/NandiVardhan2007/Awara"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-ink)] text-white text-xs sm:text-sm font-medium hover:bg-[var(--accent-brass)] transition-all hover:-translate-y-0.5"
            >
              <span>View on GitHub</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="top" className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-brass-soft)] border border-[var(--accent-brass)]/25 text-[var(--accent-brass)] text-xs font-mono uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Multilingual WhatsApp &amp; Voice AI Platform</span>
            </div>

            <KineticHeading
              as="h1"
              immediate
              lines={[
                "One AI concierge engine.",
                "Voice, vision, and CRM",
                "for any service business.",
              ]}
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
            />

            <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-[58ch]">
              Awara turns incoming WhatsApp text, voice notes, and photos into grounded answers,
              branded PDF estimates, and slot-verified bookings—backed by RAG/CAG/MAG memory,
              multi-key LLM rotation, a Next.js Admin Studio, and a Flutter Android Owner App.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#use-cases"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--bg-ink)] text-white text-sm font-medium hover:bg-[var(--accent-brass)] transition-all hover:-translate-y-0.5"
              >
                <span>Explore Use Cases</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#setup"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-medium hover:border-[var(--text-primary)] transition-all hover:-translate-y-0.5"
              >
                <Terminal className="w-4 h-4 text-[var(--accent-brass)]" />
                <span>Self-Host Setup</span>
              </a>
              <a
                href="#walkthrough"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-medium hover:border-[var(--text-primary)] transition-all hover:-translate-y-0.5"
              >
                <span>Watch Walkthrough</span>
                <ArrowUpRight className="w-4 h-4 text-[var(--accent-brass)]" />
              </a>
            </div>
          </div>

          {/* Signature Moment: Live Scroll-Reactive Pipeline Simulator */}
          <div
            className="lg:col-span-5"
            style={{
              transform: `translateY(${Math.min(28, scrollY * 0.04)}px)`,
            }}
          >
            <div className="rounded-2xl bg-[var(--bg-ink)] text-white p-6 shadow-2xl border border-white/10 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-gold)]">
                    Live Request Pipeline
                  </div>
                  <div className="text-sm font-medium text-white/90 mt-0.5">
                    {selectedUseCase.sector}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-mono text-[11px]">
                  MIT · Pluggable
                </span>
              </div>

              <div className="space-y-2.5">
                {PIPELINE_STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const isActive = idx === activePipelineIdx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setActivePipelineIdx(idx)}
                      className={`w-full text-left flex items-center gap-3.5 p-3 rounded-xl border transition-all duration-300 ${
                        isActive
                          ? "bg-white/10 border-[var(--accent-gold)]/60 translate-x-1"
                          : "bg-white/[0.03] border-white/5 hover:bg-white/[0.06]"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isActive
                            ? "bg-[var(--accent-gold)] text-[var(--bg-ink)]"
                            : "bg-white/10 text-white/70"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-white flex items-center justify-between">
                          <span>{step.label}</span>
                          {isActive && (
                            <span className="font-mono text-[10px] text-[var(--accent-gold)] animate-pulse-flow">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-white/60 truncate">{step.detail}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-white/[0.05] border border-white/10 p-3.5 text-xs text-white/80 space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-gold)]">
                  Sample Output ({selectedUseCase.sampleLanguage})
                </div>
                <p className="leading-relaxed">{selectedUseCase.aiReply}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: USE CASES */}
      <section id="use-cases" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto space-y-12">
          <ScrollReveal className="max-w-2xl space-y-4">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent-brass)]">
              01 · Where Awara Works
            </div>
            <KineticHeading
              as="h2"
              lines={["Built for any business", "that talks to customers."]}
              className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1]"
            />
            <p className="text-[var(--text-secondary)] text-base leading-relaxed">
              Every industry profile lives in{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">knowledge_base.py</code>{" "}
              and the Admin Studio&apos;s Persona tab. Pick a domain below to inspect how Awara handles real inquiries.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {USE_CASES.map((uc, idx) => {
                const active = uc.id === selectedUseCase.id;
                return (
                  <ScrollReveal key={uc.id} delayMs={idx * 60}>
                    <button
                      type="button"
                      onClick={() => setSelectedUseCase(uc)}
                      className={`w-full h-full text-left p-5 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 ${
                        active
                          ? "bg-[var(--bg-ink)] text-white border-[var(--bg-ink)] shadow-lg"
                          : "bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div
                        className={`font-mono text-[11px] uppercase tracking-wider mb-2 ${
                          active ? "text-[var(--accent-gold)]" : "text-[var(--accent-brass)]"
                        }`}
                      >
                        {uc.sector}
                      </div>
                      <div className="font-display text-lg font-semibold leading-snug mb-2">
                        {uc.title}
                      </div>
                      <p
                        className={`text-xs leading-relaxed ${
                          active ? "text-white/75" : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {uc.summary}
                      </p>
                    </button>
                  </ScrollReveal>
                );
              })}
            </div>

            <ScrollReveal className="lg:col-span-5 lg:sticky lg:top-24" direction="right">
              <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 space-y-5 shadow-[var(--shadow-card)]">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-brass)]">
                      Selected Blueprint
                    </div>
                    <h3 className="font-display text-xl font-semibold mt-0.5">
                      {selectedUseCase.sector}
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    {selectedUseCase.sampleLanguage}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                      Customer Message
                    </div>
                    <p className="text-sm text-[var(--text-primary)]">{selectedUseCase.sampleInput}</p>
                  </div>

                  <div className="rounded-xl bg-[var(--accent-brass-soft)] border border-[var(--accent-brass)]/25 p-4">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-brass)] mb-1">
                      Awara AI Response
                    </div>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                      {selectedUseCase.aiReply}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Modules Activated
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedUseCase.toolsTriggered.map((tool) => (
                      <span
                        key={tool}
                        className="px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">How to adapt:</strong>{" "}
                  {selectedUseCase.customizeTip}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* SECTION 3: ARCHITECTURE & MEMORY */}
      <section id="architecture" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto space-y-12">
          <ScrollReveal className="max-w-2xl space-y-4">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent-brass)]">
              02 · Core Architecture
            </div>
            <KineticHeading
              as="h2"
              lines={["Three memory tiers.", "Four security gates.", "Zero single-key bottlenecks."]}
              className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1]"
            />
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Database,
                tag: "RAG · CAG · MAG",
                title: "Hybrid Memory Engine",
                body: "RAG fetches catalog specs; CAG serves repeat FAQs via trigram similarity at 0 LLM tokens; MAG stores long-term customer preferences.",
              },
              {
                icon: Mic,
                tag: "Voice & Vision",
                title: "Native Audio & Photos",
                body: "Sarvam AI & Groq Whisper transcribe voice notes; Cartesia & Sarvam reply with .ogg Opus voice; Gemini Vision analyzes room photos.",
              },
              {
                icon: Zap,
                tag: "Key Rotator",
                title: "Multi-Key Pool Failover",
                body: "Round-robin pools for Gemini, Groq, NVIDIA NIM, Sarvam, and Cartesia automatically cool down 429 rate-limited keys.",
              },
              {
                icon: Lock,
                tag: "Guardrails",
                title: "Defense in Depth",
                body: "Whitelist Gate, prompt-injection shield, untrusted-link blocker, magic-byte archive/EXE checks, and outbound secret redaction.",
              },
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <ScrollReveal key={card.title} delayMs={i * 80}>
                  <div className="h-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 space-y-4 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] transition-all hover:-translate-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="w-10 h-10 rounded-xl bg-[var(--accent-brass-soft)] text-[var(--accent-brass)] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">{card.tag}</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold">{card.title}</h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{card.body}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>

          <ScrollReveal>
            <div className="rounded-2xl bg-[var(--bg-ink)] text-white p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-start gap-3.5">
                <Layers className="w-5 h-5 text-[var(--accent-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-sm">FastAPI Backend (:8000)</div>
                  <p className="text-xs text-white/70 mt-1">
                    SQLite persistence, PDF quote generator, slot availability engine, and Google Sheets sync.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <Globe className="w-5 h-5 text-[var(--accent-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-sm">Next.js Admin Studio (:3001)</div>
                  <p className="text-xs text-white/70 mt-1">
                    Live Inbox, Human Takeover, Leads CRM, Voice Sandbox, RAG/MAG editor, and QR Mobile Pairing.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <Smartphone className="w-5 h-5 text-[var(--accent-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-sm">Flutter Android App</div>
                  <p className="text-xs text-white/70 mt-1">
                    Scan the Studio QR code to manage chats, leads, and receive local appointment push alerts on mobile.
                  </p>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 4: PLUGGABLE WHATSAPP CONNECTIONS */}
      <section id="whatsapp" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto space-y-12">
          <ScrollReveal className="max-w-3xl space-y-4">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent-brass)]">
              03 · Transport Layer
            </div>
            <KineticHeading
              as="h2"
              lines={["Uses open-source WAHA.", "Ready for any WhatsApp provider."]}
              className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1]"
            />
            <p className="text-[var(--text-secondary)] text-base leading-relaxed">
              This repository uses the open-source <strong>WAHA</strong> server as its reference WhatsApp gateway so you can link a number via QR code in seconds. However, the transport layer is isolated inside{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">backend/app/waha_client.py</code> and{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">webhook.py</code>—you can swap in Official WhatsApp Cloud API, Evolution API, Twilio, or your own gateway without touching the AI engine.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {GATEWAY_OPTIONS.map((gw, i) => (
              <ScrollReveal key={gw.name} delayMs={i * 90}>
                <div className="h-full flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Plug className="w-5 h-5 text-[var(--accent-brass)]" />
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]">
                        {gw.badge}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-semibold">{gw.name}</h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                      {gw.description}
                    </p>
                    <ul className="space-y-1.5 pt-2">
                      {gw.pros.map((pro) => (
                        <li key={pro} className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] font-mono text-[11px] text-[var(--text-muted)]">
                    {gw.endpointHint}
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: WHAT NEEDS TO BE CONFIGURED */}
      <section id="configure" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-[var(--border-subtle)]">
        <div className="max-w-5xl mx-auto space-y-10">
          <ScrollReveal className="space-y-4">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent-brass)]">
              04 · Configuration Checklist
            </div>
            <KineticHeading
              as="h2"
              lines={["What you configure", "before going live."]}
              className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1]"
            />
            <p className="text-[var(--text-secondary)] text-base max-w-2xl">
              Every secret stays in <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">.env</code> (gitignored). Expand each step to see the exact environment variables and where to edit them.
            </p>
          </ScrollReveal>

          <div className="space-y-3">
            {CONFIG_ITEMS.map((item, idx) => {
              const isOpen = openConfigKey === item.key;
              return (
                <ScrollReveal key={item.key} delayMs={idx * 50}>
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden transition-shadow hover:shadow-[var(--shadow-card)]">
                    <button
                      type="button"
                      onClick={() => setOpenConfigKey(isOpen ? "" : item.key)}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left"
                    >
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-display text-lg font-semibold">{item.title}</span>
                        <span
                          className={`font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            item.required
                              ? "bg-[var(--accent-brass-soft)] text-[var(--accent-brass)]"
                              : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                          }`}
                        >
                          {item.required ? "Required" : "Optional"}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-[var(--text-muted)] transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="px-6 pb-6 pt-1 border-t border-[var(--border-subtle)] space-y-3 animate-panel-enter">
                        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                          {item.description}
                        </p>
                        <div className="text-xs text-[var(--text-muted)]">
                          <strong className="text-[var(--text-primary)]">Where:</strong> {item.where}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.envVars.map((v) => (
                            <code
                              key={v}
                              className="font-mono text-xs px-2.5 py-1 rounded-md bg-[var(--bg-ink)] text-[var(--accent-gold)]"
                            >
                              {v}
                            </code>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5.5: VIDEO WALKTHROUGH */}
      <section id="walkthrough" className="py-20 sm:py-24 px-5 sm:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="max-w-5xl mx-auto space-y-8">
          <ScrollReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-3">
              <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent-brass)]">
                Video Walkthrough
              </div>
              <KineticHeading
                as="h2"
                lines={["See Awara in action."]}
                className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.1]"
              />
            </div>
            <a
              href="https://youtu.be/Q1lGAZ8tja0"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--border-strong)] text-xs sm:text-sm font-medium hover:border-[var(--text-primary)] transition-colors self-start sm:self-auto"
            >
              <span>Open on YouTube</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </ScrollReveal>

          <ScrollReveal>
            <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-ink)] shadow-[var(--shadow-card)] relative">
              {playVideo ? (
                <iframe
                  className="w-full h-full"
                  src="https://www.youtube.com/embed/Q1lGAZ8tja0?autoplay=1&rel=0"
                  title="Awara — Full Platform Walkthrough"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlayVideo(true)}
                  aria-label="Play Awara walkthrough video"
                  className="group relative w-full h-full flex items-center justify-center focus:outline-none"
                >
                  <img
                    src="https://i.ytimg.com/vi/Q1lGAZ8tja0/hqdefault.jpg"
                    alt="Awara video walkthrough thumbnail"
                    className="w-full h-full object-cover opacity-80 group-hover:scale-[1.02] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                  <span className="relative z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[var(--accent-gold)] text-[var(--bg-ink)] flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform duration-300">
                    <svg className="w-7 h-7 sm:w-8 sm:h-8 ml-1" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                  <span className="absolute bottom-4 left-5 z-10 text-left text-white">
                    <span className="block font-mono text-[11px] uppercase tracking-wider text-[var(--accent-gold)]">
                      Click to Play Embed
                    </span>
                    <span className="block text-sm sm:text-base font-medium">
                      Awara — Full Platform Walkthrough
                    </span>
                  </span>
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              If embedded playback is blocked by your browser or network,{" "}
              <a
                href="https://youtu.be/Q1lGAZ8tja0"
                target="_blank"
                rel="noreferrer"
                className="underline text-[var(--accent-brass)] hover:text-[var(--text-primary)]"
              >
                watch directly on YouTube
              </a>
              .
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 6: SETUP INSTRUCTIONS */}
      <section id="setup" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-ink)] text-white">
        <div className="max-w-5xl mx-auto space-y-10">
          <ScrollReveal className="space-y-4">
            <div className="font-mono text-xs uppercase tracking-wider text-[var(--accent-gold)]">
              05 · Quick Start
            </div>
            <KineticHeading
              as="h2"
              lines={["Up and running", "in under five minutes."]}
              className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-white"
            />
            <p className="text-white/70 text-base max-w-2xl">
              Prerequisites: Python 3.12+, Node.js 20+, and <code className="font-mono text-xs text-[var(--accent-gold)]">ffmpeg</code> in your PATH for `.ogg` Opus voice notes.
            </p>
          </ScrollReveal>

          <div className="rounded-2xl border border-white/15 bg-white/[0.04] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                {(["quick", "manual", "verify"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSetupTab(tab)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                      setupTab === tab
                        ? "bg-[var(--accent-gold)] text-[var(--bg-ink)]"
                        : "text-white/70 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    {tab === "quick" ? "One-Click Launch" : tab === "manual" ? "Manual Services" : "Tests & Build"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => copyText(setupTab, setupCommands[setupTab].code)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-mono transition-colors"
              >
                {copiedCmd === setupTab ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-3">
              <div className="font-mono text-xs text-[var(--accent-gold)]">
                {setupCommands[setupTab].title}
              </div>
              <pre className="font-mono text-xs sm:text-sm text-white/90 overflow-x-auto leading-relaxed">
                <code>{setupCommands[setupTab].code}</code>
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-white/75">
            <div className="rounded-xl border border-white/10 p-4 flex items-start gap-3">
              <FileText className="w-4 h-4 text-[var(--accent-gold)] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">1. Link WhatsApp</div>
                <p className="mt-1">Open the Admin Studio on port 3001 and scan the QR code, or point your Cloud API webhook to `/webhook/waha`.</p>
              </div>
            </div>
            <div className="rounded-xl border border-white/10 p-4 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[var(--accent-gold)] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">2. Whitelist Test Numbers</div>
                <p className="mt-1">Add your test phone number under Whitelist Gate so only approved contacts receive AI replies.</p>
              </div>
            </div>
            <div className="rounded-xl border border-white/10 p-4 flex items-start gap-3">
              <Bot className="w-4 h-4 text-[var(--accent-gold)] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">3. Customize &amp; Ship</div>
                <p className="mt-1">Edit your persona, upload catalog visuals, test in Voice Sandbox, and pair the Android app via QR.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-10 px-5 sm:px-8 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-sm text-[var(--text-primary)]">Awara</span>
            <span>·</span>
            <span>Open-Source Multilingual WhatsApp &amp; Voice AI Concierge (MIT License)</span>
          </div>
          <div className="flex items-center gap-5">
            <a
              href="https://github.com/NandiVardhan2007/Awara"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              GitHub Repository
            </a>
            <a href="#top" className="hover:text-[var(--text-primary)] transition-colors">
              Back to Top
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
