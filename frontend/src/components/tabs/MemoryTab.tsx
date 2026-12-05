import React, { useState } from "react";
import { BookOpen, Database, Layers, Plus, Sparkles, Trash2, Zap } from "lucide-react";
import { api } from "@/lib/api";
import type { CagEntry, Lesson, MagFact, RagDocument } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  FieldLabel,
  KpiCard,
  inputBaseClass,
} from "@/components/ui";

export function MemoryTab({
  activeBizId,
  ragDocs,
  cagEntries,
  cagHits,
  magFacts,
  lessons,
  onRefresh,
  notify,
}: {
  activeBizId: string;
  ragDocs: RagDocument[];
  cagEntries: CagEntry[];
  cagHits: number;
  magFacts: MagFact[];
  lessons: Lesson[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [ragForm, setRagForm] = useState({ title: "", category: "catalog", content: "" });
  const [magForm, setMagForm] = useState({ chat_id: "", fact_key: "", fact_value: "" });
  const [lessonInput, setLessonInput] = useState("");

  const handleAddRag = async () => {
    if (!ragForm.title.trim() || !ragForm.content.trim()) return;
    await api.addRagDoc({ business_id: activeBizId, ...ragForm });
    setRagForm({ title: "", category: "catalog", content: "" });
    await onRefresh();
    notify("Document indexed into RAG");
  };

  const handleDeleteRag = async (id: number) => {
    await api.deleteRagDoc(id);
    await onRefresh();
  };

  const handleDeleteCag = async (id: number) => {
    await api.deleteCagEntry(id);
    await onRefresh();
  };

  const handleAddMag = async () => {
    if (!magForm.chat_id.trim() || !magForm.fact_key.trim() || !magForm.fact_value.trim()) return;
    await api.addMagFact(magForm);
    setMagForm({ chat_id: "", fact_key: "", fact_value: "" });
    await onRefresh();
    notify("Customer memory saved");
  };

  const handleDeleteMag = async (id: number) => {
    await api.deleteMagFact(id);
    await onRefresh();
  };

  const handleAddLesson = async () => {
    if (!lessonInput.trim()) return;
    await api.addLesson({ business_id: activeBizId, rule_text: lessonInput });
    setLessonInput("");
    await onRefresh();
    notify("Showroom rule added");
  };

  const handleDeleteLesson = async (id: number) => {
    await api.deleteLesson(id);
    await onRefresh();
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <KpiCard
          label="RAG Knowledge Docs"
          value={ragDocs.length}
          subtext="Indexed showroom specifications"
          icon={BookOpen}
        />
        <KpiCard
          label="CAG Cached Replies"
          value={`${cagEntries.length} (${cagHits} hits)`}
          subtext="Zero-token cached responses"
          icon={Zap}
          accentTone="emerald"
        />
        <KpiCard
          label="MAG Customer Facts"
          value={magFacts.length}
          subtext="Saved customer preferences"
          icon={Database}
          accentTone="brass"
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[var(--accent-brass)]" />
            <CardTitle>RAG — Retrieval-Augmented Knowledge Base</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <FieldLabel htmlFor="rag-title">Document Title</FieldLabel>
              <input
                id="rag-title"
                value={ragForm.title}
                onChange={(e) => setRagForm({ ...ragForm, title: e.target.value })}
                placeholder="e.g., Zebra Blinds Pricing"
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="rag-cat">Category</FieldLabel>
              <select
                id="rag-cat"
                value={ragForm.category}
                onChange={(e) => setRagForm({ ...ragForm, category: e.target.value })}
                className={inputBaseClass}
              >
                <option value="catalog">Catalog</option>
                <option value="materials">Materials</option>
                <option value="pricing">Pricing</option>
                <option value="faq">FAQ</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <FieldLabel htmlFor="rag-content">Specifications &amp; Facts</FieldLabel>
              <input
                id="rag-content"
                value={ragForm.content}
                onChange={(e) => setRagForm({ ...ragForm, content: e.target.value })}
                placeholder="Detailed specs, pricing, or showroom facts..."
                className={inputBaseClass}
              />
            </div>
          </div>
          <Button variant="primary" onClick={handleAddRag}>
            <Plus className="w-4 h-4" />
            <span>Index Document into RAG</span>
          </Button>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ragDocs.map((d) => (
              <div
                key={d.id}
                className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-2">
                    <Badge tone="brass" className="font-mono uppercase">
                      {d.business_id} · {d.category}
                    </Badge>
                    <h3 className="font-semibold text-sm text-[var(--text-primary)]">{d.title}</h3>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => handleDeleteRag(d.id)}
                    className="min-h-[36px] px-2 text-[var(--text-secondary)] hover:text-rose-700"
                    title="Delete document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{d.content}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-emerald-700" />
              <CardTitle>CAG — Cache-Augmented Generation</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[360px] overflow-y-auto">
              {cagEntries.length === 0 && (
                <EmptyState
                  icon={Zap}
                  title="No Cached Queries Yet"
                  description="Run a Sandbox or WhatsApp query to populate cached answers."
                />
              )}
              {cagEntries.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono uppercase text-[var(--accent-brass)]">
                      {c.language} · {c.hits} hits · {c.tokens_saved} toks saved
                    </span>
                    <Button
                      variant="ghost"
                      onClick={() => handleDeleteCag(c.id)}
                      className="min-h-[32px] px-2 text-[var(--text-secondary)] hover:text-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{c.query_text}</p>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {c.reply_text}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-[var(--text-primary)]" />
              <CardTitle>MAG — Long-Term Customer Memory</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={magForm.chat_id}
                onChange={(e) => setMagForm({ ...magForm, chat_id: e.target.value })}
                placeholder="chat_id / sandbox"
                className={inputBaseClass}
              />
              <input
                value={magForm.fact_key}
                onChange={(e) => setMagForm({ ...magForm, fact_key: e.target.value })}
                placeholder="key (e.g. style)"
                className={inputBaseClass}
              />
              <div className="flex gap-2">
                <input
                  value={magForm.fact_value}
                  onChange={(e) => setMagForm({ ...magForm, fact_value: e.target.value })}
                  placeholder="value"
                  className={inputBaseClass}
                />
                <Button variant="primary" onClick={handleAddMag} className="px-3 shrink-0">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {magFacts.length === 0 && (
                <EmptyState
                  icon={Database}
                  title="No Customer Facts Recorded"
                  description="Customer preferences captured from WhatsApp chats appear here."
                />
              )}
              {magFacts.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs"
                >
                  <div>
                    <span className="font-mono text-[var(--text-secondary)]">{m.chat_id}</span>
                    <span className="mx-2">·</span>
                    <strong className="text-[var(--text-primary)]">{m.fact_key}:</strong>{" "}
                    <span className="text-[var(--accent-brass)] font-semibold">{m.fact_value}</span>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => handleDeleteMag(m.id)}
                    className="min-h-[32px] px-2 text-[var(--text-secondary)] hover:text-rose-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--accent-brass)]" />
            <CardTitle>Learned Showroom Guidelines</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={lessonInput}
              onChange={(e) => setLessonInput(e.target.value)}
              placeholder="Add a rule (e.g., Always mention 24-hr free measurement in our service area)..."
              className={`${inputBaseClass} flex-1 min-w-[260px]`}
            />
            <Button variant="primary" onClick={handleAddLesson}>
              Teach Agent
            </Button>
          </div>
          <div className="space-y-2">
            {lessons.length === 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                No guidelines added yet. Customer feedback and manual rules appear here.
              </p>
            )}
            {lessons.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs"
              >
                <div>
                  <span className="font-mono uppercase text-[var(--accent-brass)] mr-2">
                    [{l.source}]
                  </span>
                  <span className="text-[var(--text-primary)]">{l.rule_text}</span>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => handleDeleteLesson(l.id)}
                  className="min-h-[32px] px-2 text-[var(--text-secondary)] hover:text-rose-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
