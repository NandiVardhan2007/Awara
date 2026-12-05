import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import type { WhitelistEntry } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FieldLabel,
  Switch,
  inputBaseClass,
} from "@/components/ui";

function formatDisplayPhone(digits: string): string {
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return `+${digits}`;
}

export function WhitelistTab({
  enabled,
  numbers,
  onRefresh,
  notify,
}: {
  enabled: boolean;
  numbers: WhitelistEntry[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [phoneInput, setPhoneInput] = useState("");
  const [labelInput, setLabelInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const handleToggle = async (next: boolean) => {
    try {
      await api.toggleWhitelist(next);
      await onRefresh();
      notify(next ? "Whitelist enforcement enabled" : "Whitelist enforcement paused (open mode)");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to update whitelist mode");
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim()) return;
    setSubmitting(true);
    try {
      await api.addWhitelistNumber(phoneInput.trim(), labelInput.trim());
      setPhoneInput("");
      setLabelInput("");
      await onRefresh();
      notify("Number added to automation whitelist");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Enter a valid phone number");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: number, phone: string) => {
    await api.removeWhitelistNumber(id);
    await onRefresh();
    notify(`Removed ${formatDisplayPhone(phone)} from whitelist`);
  };

  const handleClearDb = async () => {
    setClearing(true);
    try {
      await api.clearHistory();
      setConfirmClear(false);
      await onRefresh();
      notify("All chat history, leads, appointments, and memory caches cleared");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to clear history");
    } finally {
      setClearing(false);
    }
  };

  const filtered = numbers.filter((n) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return n.phone.includes(q) || (n.label || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-8">
      {/* Automation Gate Pipeline Visualizer */}
      <Card className="p-6 bg-gradient-to-br from-[var(--bg-surface)] to-[var(--bg-subtle)]/50">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent-brass)]">
              Webhook Access Architecture
            </p>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-1">
              WhatsApp Automation Gate
            </h2>
          </div>
          <div className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {enabled ? "Strict Whitelist Active" : "Open Mode (All Numbers)"}
            </span>
            <Switch
              checked={enabled}
              onChange={handleToggle}
              label="Toggle whitelist enforcement"
            />
          </div>
        </div>

        {/* Visual Flow Nodes */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[var(--bg-subtle)] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4 text-[var(--text-primary)]" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Incoming WAHA</p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">Text, Voice, Photo</p>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border flex items-center gap-3 transition-colors ${
              enabled
                ? "bg-emerald-50/70 border-emerald-200"
                : "bg-amber-50/70 border-amber-200"
            }`}
          >
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                enabled ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
              }`}
            >
              {enabled ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {enabled ? "Whitelist Gate" : "Gate Bypassed"}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate tabular-nums">
                {enabled ? `${numbers.length} allowed numbers` : "Replying to everyone"}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[var(--accent-brass-soft)] flex items-center justify-center shrink-0">
              <Brain className="w-4 h-4 text-[var(--accent-brass)]" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Guardrails + RAG</p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">Only if permitted</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-ink)] text-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold">Automated Reply</p>
              <p className="text-[11px] text-stone-300 truncate">
                {enabled && numbers.length === 0
                  ? "Paused (0 numbers)"
                  : "Same-language response"}
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />
          </div>
        </div>
      </Card>

      {/* Add Number + Allowed List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Allow a Phone Number</CardTitle>
            <CardDescription>
              Numbers outside this list will not receive automated replies or be logged when enforcement is on.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <FieldLabel htmlFor="wl-phone">WhatsApp Number</FieldLabel>
                <input
                  id="wl-phone"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="e.g., +91 98765 43210 or 9876543210"
                  className={`${inputBaseClass} font-mono`}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="wl-label">Contact Label (Optional)</FieldLabel>
                <input
                  id="wl-label"
                  value={labelInput}
                  onChange={(e) => setLabelInput(e.target.value)}
                  placeholder="e.g., Alex Rivera — Downtown"
                  className={inputBaseClass}
                />
              </div>
              <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                <Plus className="w-4 h-4" />
                <span>{submitting ? "Adding..." : "Add to Whitelist"}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>Allowed Numbers</CardTitle>
              <Badge tone={enabled ? "emerald" : "neutral"} className="font-mono tabular-nums">
                {numbers.length}
              </Badge>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter numbers or labels..."
                className={`${inputBaseClass} pl-10`}
              />
            </div>
          </CardHeader>
          <CardContent className="flex-1">
            {filtered.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title={numbers.length === 0 ? "Whitelist Is Empty" : "No Matching Numbers"}
                description={
                  numbers.length === 0
                    ? "Add at least one WhatsApp number on the left to enable automated replies for that contact."
                    : "Try a different search term."
                }
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((item) => (
                  <div
                    key={item.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                        {formatDisplayPhone(item.phone)}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {item.label || "No label"} · Added {item.created_at}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() => handleRemove(item.id, item.phone)}
                      aria-label={`Remove ${item.phone}`}
                      className="text-rose-700 hover:bg-rose-50 hover:text-rose-800 px-3"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Danger Zone: Clear History & Reset DB */}
      <Card className="border-rose-200/80 bg-rose-50/30">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <span className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Clear Conversation History &amp; Reset Database
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Permanently deletes all chats, messages, leads, appointments, cached replies (CAG), and customer memory facts (MAG). Your whitelist, showroom persona, and RAG catalog documents are preserved.
              </p>
            </div>
          </div>

          {!confirmClear ? (
            <Button variant="danger" onClick={() => setConfirmClear(true)}>
              <Trash2 className="w-4 h-4" />
              <span>Clear All History</span>
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setConfirmClear(false)}
                disabled={clearing}
              >
                Cancel
              </Button>
              <Button variant="danger" onClick={handleClearDb} disabled={clearing}>
                {clearing ? "Clearing..." : "Confirm Permanent Wipe"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
