import React, { useState } from "react";
import { Sparkles, Upload, Wand2 } from "lucide-react";
import { API_BASE, api } from "@/lib/api";
import type { CatalogItem, RoomRedesignResult } from "@/lib/types";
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

export function CatalogTab({
  catalogItems,
  onSelectLightbox,
  onRefresh,
  notify,
}: {
  catalogItems: CatalogItem[];
  onSelectLightbox: (item: CatalogItem) => void;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [roomFile, setRoomFile] = useState<File | null>(null);
  const [roomPrompt, setRoomPrompt] = useState(
    "Upgrade with warm wood finishes and LED cove lighting"
  );
  const [roomResult, setRoomResult] = useState<RoomRedesignResult | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);

  const [genPrompt, setGenPrompt] = useState("");
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState("");

  const handleRoomRedesign = async () => {
    if (!roomFile) return;
    setRoomLoading(true);
    setRoomResult(null);
    try {
      const fd = new FormData();
      fd.append("file", roomFile);
      fd.append("prompt", roomPrompt);
      fd.append("language", "en");
      const data = await api.redesignRoom(fd);
      setRoomResult(data);
      await onRefresh();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Room analysis failed");
    } finally {
      setRoomLoading(false);
    }
  };

  const handleGenerateDesign = async () => {
    if (!genPrompt.trim()) return;
    setGenLoading(true);
    setGenError("");
    try {
      await api.generateCatalogDesign(genPrompt);
      setGenPrompt("");
      await onRefresh();
      notify("Custom design generated & added to catalog");
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Upload className="w-5 h-5 text-[var(--accent-brass)]" />
              <CardTitle>Room Photo Analyzer (Gemini Vision)</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <FieldLabel htmlFor="room-file">Customer Room Photo</FieldLabel>
              <input
                id="room-file"
                type="file"
                accept="image/*"
                onChange={(e) => setRoomFile(e.target.files?.[0] || null)}
                className="w-full min-h-[44px] text-xs border border-[var(--border-subtle)] rounded-xl p-2 bg-[var(--bg-subtle)]"
              />
            </div>
            <div>
              <FieldLabel htmlFor="room-prompt">Design Direction</FieldLabel>
              <input
                id="room-prompt"
                value={roomPrompt}
                onChange={(e) => setRoomPrompt(e.target.value)}
                placeholder="What interior options should we suggest?"
                className={inputBaseClass}
              />
            </div>
            <Button
              variant="primary"
              onClick={handleRoomRedesign}
              disabled={roomLoading || !roomFile}
              className="w-full"
            >
              {roomLoading ? "Analyzing Room..." : "Analyze & Match Catalog"}
            </Button>

            {roomResult && (
              <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-3 text-sm">
                <Badge tone="brass" className="font-mono">
                  {roomResult.vision_provider}
                </Badge>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  <strong className="text-[var(--text-primary)]">Room Analysis:</strong>{" "}
                  {roomResult.analysis}
                </p>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  <strong>Recommendation:</strong> {roomResult.recommendation}
                </p>
                {roomResult.matched_catalog_url && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-mono text-[var(--text-secondary)]">
                      Suggested Match: {roomResult.matched_catalog_title}
                    </p>
                    <img
                      src={`${API_BASE}${roomResult.matched_catalog_url}`}
                      alt={roomResult.matched_catalog_title || "Catalog match"}
                      className="rounded-xl border border-[var(--border-subtle)] w-full max-h-64 object-cover"
                    />
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-[var(--accent-brass)]" />
              <CardTitle>Generate Custom Catalog Concept</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <FieldLabel htmlFor="gen-prompt">Interior Concept Prompt</FieldLabel>
              <textarea
                id="gen-prompt"
                rows={3}
                value={genPrompt}
                onChange={(e) => setGenPrompt(e.target.value)}
                placeholder="e.g., Warm teakwood fluted wall panels with sheer linen curtains in a sunlit modern 3BHK living room"
                className={textareaBaseClass}
              />
            </div>
            {genError && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2">
                {genError}
              </p>
            )}
            <Button
              variant="brass"
              onClick={handleGenerateDesign}
              disabled={genLoading || !genPrompt.trim()}
              className="w-full"
            >
              <Sparkles className="w-4 h-4" />
              <span>{genLoading ? "Generating Concept..." : "Generate & Add to Catalog"}</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {catalogItems.map((item) => (
          <Card
            key={item.filename}
            interactive
            onClick={() => onSelectLightbox(item)}
            className="group overflow-hidden"
          >
            <div className="aspect-[4/3] overflow-hidden bg-[var(--bg-subtle)]">
              <img
                src={`${API_BASE}${item.url}`}
                alt={item.title}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs font-mono uppercase text-[var(--accent-brass)]">
                {item.business_id}
              </span>
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">{item.title}</h3>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
