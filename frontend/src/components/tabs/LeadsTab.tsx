import React, { useState } from "react";
import { Download, FileSpreadsheet, FileText, Search, Send, Users, X } from "lucide-react";
import { API_BASE, api } from "@/lib/api";
import type { Lead } from "@/lib/types";
import { Button, Card, EmptyState, FieldLabel, inputBaseClass } from "@/components/ui";

const STAGE_STYLES: Record<string, string> = {
  new: "bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
  qualified: "bg-sky-50 text-sky-800 border-sky-200",
  visit_booked: "bg-amber-50 text-amber-800 border-amber-200",
  quoted: "bg-violet-50 text-violet-800 border-violet-200",
  won: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

const LEAD_STAGES = ["new", "qualified", "visit_booked", "quoted", "won"];

export function LeadsTab({
  leads,
  sheetsUrl,
  onSheetsUrlChange,
  onRefresh,
  notify,
}: {
  leads: Lead[];
  sheetsUrl: string;
  onSheetsUrlChange: (url: string) => void;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [leadSearch, setLeadSearch] = useState("");
  const [leadStageFilter, setLeadStageFilter] = useState("all");
  const [followupId, setFollowupId] = useState<string | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<Lead | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    service: "Roller Window Blinds",
    area_sqft: "120",
    rate_per_sqft: "125",
    notes: "",
  });
  const [sendingQuote, setSendingQuote] = useState(false);

  const handleFollowup = async (lead: Lead) => {
    setFollowupId(lead.chat_id);
    try {
      await api.sendLeadFollowup(lead.chat_id);
      await onRefresh();
      notify(`AI follow-up sent to ${lead.name || lead.phone}`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Follow-up failed");
    } finally {
      setFollowupId(null);
    }
  };

  const handleSendQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteTarget) return;
    setSendingQuote(true);
    try {
      const res = await api.sendQuotePdf({
        chat_id: quoteTarget.chat_id,
        customer_name: quoteTarget.name || quoteTarget.phone,
        phone: quoteTarget.phone,
        service: quoteForm.service,
        area_sqft: Number(quoteForm.area_sqft) || 100,
        rate_per_sqft: Number(quoteForm.rate_per_sqft) || 120,
        notes: quoteForm.notes,
      });
      setQuoteTarget(null);
      await onRefresh();
      notify(`PDF Estimate (Rs ${res.total.toLocaleString()}) sent via WhatsApp`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to send PDF quote");
    } finally {
      setSendingQuote(false);
    }
  };

  const handleLeadStatus = async (chatId: string, status: string) => {
    await api.updateLeadStatus(chatId, status);
    await onRefresh();
    notify(`Lead updated to ${status}`);
  };

  const handleSyncSheets = async () => {
    try {
      await api.saveSheetsConfig(sheetsUrl);
      const data = await api.syncSheets();
      notify(
        `Synced ${data.leads_count} leads & ${data.appointments_count} visits to Google Sheets`
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Configure a valid Apps Script Web App URL first");
    }
  };

  const filteredLeads = leads.filter((l) => {
    const matchesStage = leadStageFilter === "all" || l.status === leadStageFilter;
    const q = leadSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (l.name || "").toLowerCase().includes(q) ||
      (l.phone || "").toLowerCase().includes(q) ||
      (l.location || "").toLowerCase().includes(q) ||
      (l.service_needed || "").toLowerCase().includes(q);
    return matchesStage && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <Card className="p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
          <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
          <span>Google Sheets Sync</span>
        </div>
        <input
          value={sheetsUrl}
          onChange={(e) => onSheetsUrlChange(e.target.value)}
          placeholder="Paste Google Apps Script Web App URL..."
          className={`${inputBaseClass} flex-1 min-w-[240px] font-mono text-xs`}
        />
        <Button variant="primary" onClick={handleSyncSheets} className="text-xs">
          Sync Now
        </Button>
        <a
          href={`${API_BASE}/api/admin/export/leads.csv`}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition"
        >
          <Download className="w-4 h-4" />
          <span>Leads CSV</span>
        </a>
        <a
          href={`${API_BASE}/api/admin/export/appointments.csv`}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition"
        >
          <Download className="w-4 h-4" />
          <span>Visits CSV</span>
        </a>
      </Card>

      <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 top-3.5" />
          <input
            value={leadSearch}
            onChange={(e) => setLeadSearch(e.target.value)}
            placeholder="Search by name, phone, location, or service..."
            className={`${inputBaseClass} pl-10`}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {["all", ...LEAD_STAGES].map((st) => (
            <button
              key={st}
              onClick={() => setLeadStageFilter(st)}
              className={`cursor-pointer min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-brass)] ${
                leadStageFilter === st
                  ? "bg-[var(--bg-ink)] text-white"
                  : "bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>
      </Card>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            <tr>
              <th className="p-4">Contact</th>
              <th className="p-4">Lang</th>
              <th className="p-4">Property</th>
              <th className="p-4">Service Needed</th>
              <th className="p-4">Location</th>
              <th className="p-4">Budget</th>
              <th className="p-4">Pipeline Stage</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filteredLeads.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <EmptyState
                    icon={Users}
                    title="No Leads Match This Filter"
                    description="Clear the search box or stage filter to view all inquiries."
                  />
                </td>
              </tr>
            )}
            {filteredLeads.map((l) => (
              <tr key={l.id} className="hover:bg-[var(--bg-subtle)]/50 transition">
                <td className="p-4 font-medium">
                  {l.name || l.phone}
                  <div className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">
                    {l.phone}
                  </div>
                </td>
                <td className="p-4 font-mono uppercase text-xs">{l.language}</td>
                <td className="p-4">{l.property_type || "—"}</td>
                <td className="p-4">{l.service_needed || "—"}</td>
                <td className="p-4">{l.location || "—"}</td>
                <td className="p-4">{l.budget_range || "—"}</td>
                <td className="p-4">
                  <select
                    aria-label={`Stage for ${l.name || l.phone}`}
                    value={l.status}
                    onChange={(e) => handleLeadStatus(l.chat_id, e.target.value)}
                    className={`cursor-pointer border rounded-xl px-3 py-2 text-xs font-medium min-h-[36px] ${
                      STAGE_STYLES[l.status] || "bg-white border-[var(--border-subtle)]"
                    }`}
                  >
                    {LEAD_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-4">
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setQuoteForm({
                          service: l.service_needed || "Roller Window Blinds",
                          area_sqft: "120",
                          rate_per_sqft: "125",
                          notes: "",
                        });
                        setQuoteTarget(l);
                      }}
                      className="min-h-[36px] px-3 text-xs"
                      title="Generate & Send PDF Estimate"
                    >
                      <FileText className="w-3.5 h-3.5 text-[var(--accent-brass)]" />
                      <span>Quote PDF</span>
                    </Button>
                    <Button
                      variant="primary"
                      disabled={followupId === l.chat_id}
                      onClick={() => handleFollowup(l)}
                      className="min-h-[36px] px-3 text-xs"
                      title="Send AI Follow-Up on WhatsApp"
                    >
                      <Send className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
                      <span>{followupId === l.chat_id ? "Sending..." : "Follow-Up"}</span>
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {quoteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQuoteTarget(null)}
        >
          <Card
            className="max-w-md w-full p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent-brass)]">
                  Branded Estimate PDF
                </p>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Quote for {quoteTarget.name || quoteTarget.phone}
                </h3>
              </div>
              <Button variant="ghost" onClick={() => setQuoteTarget(null)} className="px-2">
                <X className="w-4 h-4" />
              </Button>
            </div>
            <form onSubmit={handleSendQuote} onClick={(e) => e.stopPropagation()} className="space-y-4">
              <div>
                <FieldLabel htmlFor="q-service">Service / Item</FieldLabel>
                <input
                  id="q-service"
                  value={quoteForm.service}
                  onChange={(e) => setQuoteForm({ ...quoteForm, service: e.target.value })}
                  className={inputBaseClass}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel htmlFor="q-area">Area (sq.ft)</FieldLabel>
                  <input
                    id="q-area"
                    type="number"
                    min="1"
                    value={quoteForm.area_sqft}
                    onChange={(e) => setQuoteForm({ ...quoteForm, area_sqft: e.target.value })}
                    className={`${inputBaseClass} font-mono`}
                    required
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="q-rate">Rate (Rs / sq.ft)</FieldLabel>
                  <input
                    id="q-rate"
                    type="number"
                    min="1"
                    value={quoteForm.rate_per_sqft}
                    onChange={(e) => setQuoteForm({ ...quoteForm, rate_per_sqft: e.target.value })}
                    className={`${inputBaseClass} font-mono`}
                    required
                  />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="q-notes">Notes (Optional)</FieldLabel>
                <input
                  id="q-notes"
                  value={quoteForm.notes}
                  onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
                  placeholder="e.g., Includes motorized track & installation"
                  className={inputBaseClass}
                />
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-between text-sm">
                <span className="text-[var(--text-secondary)]">Estimated Total</span>
                <span className="font-display text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  Rs{" "}
                  {(
                    (Number(quoteForm.area_sqft) || 0) *
                    (Number(quoteForm.rate_per_sqft) || 0)
                  ).toLocaleString()}
                </span>
              </div>
              <Button type="submit" variant="primary" disabled={sendingQuote} className="w-full">
                <Send className="w-4 h-4 text-[var(--accent-gold)]" />
                <span>{sendingQuote ? "Sending PDF..." : "Send PDF on WhatsApp"}</span>
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
