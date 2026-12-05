import React, { useState } from "react";
import { Activity } from "lucide-react";
import { api } from "@/lib/api";
import type { SandboxResult } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FieldLabel,
  inputBaseClass,
  textareaBaseClass,
} from "@/components/ui";

const SAMPLE_MESSAGES = [
  {
    label: "3BHK Kitchen & Blinds (EN)",
    text: "Hi, I need roller blinds and modular kitchen for my 3BHK in Downtown.",
  },
  {
    label: "కర్టెన్లు & బ్లైండ్స్ (TE)",
    text: "నమస్కారం అండి, మాకు వి ఎల్ పురంలో కర్టెన్లు మరియు బ్లైండ్స్ కావాలి.",
  },
  {
    label: "मॉड्यूलर किचन (HI)",
    text: "नमस्ते, हमें तिलक रोड पर 3BHK के लिए मॉड्यूलर किचन चाहिए।",
  },
];

export function SandboxTab({
  onRefresh,
  notify,
}: {
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [sandboxMsg, setSandboxMsg] = useState(SAMPLE_MESSAGES[0].text);
  const [sandboxLang, setSandboxLang] = useState("auto");
  const [sandboxVoice, setSandboxVoice] = useState(true);
  const [sandboxResult, setSandboxResult] = useState<SandboxResult | null>(null);
  const [sandboxLoading, setSandboxLoading] = useState(false);

  const handleSandboxRun = async () => {
    setSandboxLoading(true);
    setSandboxResult(null);
    try {
      const data = await api.runSandbox({
        message: sandboxMsg,
        language: sandboxLang === "auto" ? null : sandboxLang,
        with_voice: sandboxVoice,
      });
      setSandboxResult(data);
      await onRefresh();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Sandbox test failed");
    } finally {
      setSandboxLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-[var(--accent-brass)]" />
          <CardTitle>Voice &amp; RAG/CAG/MAG Sandbox</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.label}
              onClick={() => setSandboxMsg(sample.text)}
              className="cursor-pointer min-h-[36px] text-xs px-4 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div>
          <FieldLabel htmlFor="sandbox-msg">Test Customer Inquiry</FieldLabel>
          <textarea
            id="sandbox-msg"
            rows={3}
            value={sandboxMsg}
            onChange={(e) => setSandboxMsg(e.target.value)}
            className={textareaBaseClass}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <select
            aria-label="Language override"
            value={sandboxLang}
            onChange={(e) => setSandboxLang(e.target.value)}
            className={`${inputBaseClass} w-auto cursor-pointer`}
          >
            <option value="auto">Auto-Detect Language</option>
            <option value="en">English</option>
            <option value="te">Telugu (తెలుగు)</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>

          <label className="cursor-pointer flex items-center gap-2 text-sm min-h-[44px]">
            <input
              type="checkbox"
              checked={sandboxVoice}
              onChange={(e) => setSandboxVoice(e.target.checked)}
              className="w-4 h-4 accent-[var(--bg-ink)]"
            />
            <span>Generate Voice Note (.ogg)</span>
          </label>

          <Button variant="primary" onClick={handleSandboxRun} disabled={sandboxLoading}>
            {sandboxLoading ? "Synthesizing..." : "Run Test"}
          </Button>
        </div>

        {sandboxResult && (
          <div className="p-6 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge tone="brass" className="font-mono uppercase">
                Lang: {sandboxResult.language}
              </Badge>
              <Badge tone="neutral" className="font-mono">
                LLM: {sandboxResult.llm_provider}
              </Badge>
              {sandboxResult.tts_provider && (
                <Badge tone="emerald" className="font-mono">
                  TTS: {sandboxResult.tts_provider}
                </Badge>
              )}
            </div>
            <p className="text-[var(--text-primary)] leading-relaxed">{sandboxResult.reply}</p>
            {sandboxResult.audio_ogg_base64 && (
              <audio
                controls
                src={`data:audio/ogg;base64,${sandboxResult.audio_ogg_base64}`}
                className="w-full"
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
    </div>
  );
}
