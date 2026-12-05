import React, { useState } from "react";
import { api } from "@/lib/api";
import type { KeyPool } from "@/lib/types";
import { Badge, Button, Card, FieldLabel, inputBaseClass } from "@/components/ui";

export function KeysTab({
  keys,
  onRefresh,
  notify,
}: {
  keys: KeyPool[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [newKeyProvider, setNewKeyProvider] = useState("groq");
  const [newKeyValue, setNewKeyValue] = useState("");

  const handleAddKey = async () => {
    if (!newKeyValue.trim()) return;
    await api.addKey(newKeyProvider, newKeyValue.trim());
    setNewKeyValue("");
    await onRefresh();
    notify(`Added key to ${newKeyProvider.toUpperCase()} pool`);
  };

  return (
    <div className="space-y-6">
      <Card className="p-6 flex flex-wrap gap-4 items-end">
        <div>
          <FieldLabel htmlFor="key-provider">Provider</FieldLabel>
          <select
            id="key-provider"
            value={newKeyProvider}
            onChange={(e) => setNewKeyProvider(e.target.value)}
            className={`${inputBaseClass} cursor-pointer`}
          >
            <option value="gemini">Google Gemini</option>
            <option value="groq">Groq (Whisper STT + LLM)</option>
            <option value="nvidia">NVIDIA NIM</option>
            <option value="sarvam">Sarvam AI (Indic STT/TTS)</option>
            <option value="cartesia">Cartesia (Sonic-3 TTS)</option>
          </select>
        </div>
        <div className="flex-1 min-w-[260px]">
          <FieldLabel htmlFor="key-value">API Key</FieldLabel>
          <input
            id="key-value"
            value={newKeyValue}
            onChange={(e) => setNewKeyValue(e.target.value)}
            placeholder="Paste API key..."
            className={`${inputBaseClass} font-mono`}
          />
        </div>
        <Button variant="primary" onClick={handleAddKey}>
          Add to Rotation Pool
        </Button>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {keys.map((pool) => (
          <Card key={pool.provider} className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold uppercase text-base">{pool.provider}</h3>
              <Badge
                tone={pool.available_keys > 0 ? "emerald" : "neutral"}
                className="font-mono tabular-nums"
              >
                {pool.available_keys}/{pool.total_keys} ready
              </Badge>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                <span>
                  Remaining:{" "}
                  <strong className="text-[var(--text-primary)] tabular-nums">
                    {(pool.total_remaining || 0).toLocaleString()}
                  </strong>{" "}
                  {pool.unit_label}
                </span>
                <span className="font-mono tabular-nums">
                  {pool.total_keys === 0 ? "0%" : `${pool.remaining_pct}%`}
                </span>
              </div>
              <div className="w-full h-2 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    pool.total_keys === 0
                      ? "bg-stone-300"
                      : pool.remaining_pct > 25
                      ? "bg-[var(--bg-ink)]"
                      : "bg-amber-600"
                  }`}
                  style={{ width: `${pool.total_keys === 0 ? 0 : pool.remaining_pct}%` }}
                />
              </div>
            </div>
            <div className="space-y-2 text-xs">
              {pool.slots.length === 0 && (
                <p className="text-[var(--text-secondary)]">No keys configured yet.</p>
              )}
              {pool.slots.map((s, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-medium">{s.masked}</span>
                    <span className={s.in_cooldown ? "text-amber-700" : "text-emerald-700"}>
                      {s.in_cooldown
                        ? `cooldown ${s.cooldown_remaining_sec}s`
                        : `${s.requests} reqs · ${s.remaining_pct}% left`}
                    </span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)] flex justify-between">
                    <span>Used: {(s.units_used || 0).toLocaleString()}</span>
                    <span>Rem: {(s.remaining_units || 0).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
