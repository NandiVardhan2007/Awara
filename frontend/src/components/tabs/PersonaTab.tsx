import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import type { BusinessProfile, PersonaFormState } from "@/lib/types";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FieldLabel,
  inputBaseClass,
  textareaBaseClass,
} from "@/components/ui";

function toPersonaForm(biz?: BusinessProfile): PersonaFormState {
  return {
    persona_name: biz?.persona_name || "",
    persona_role: biz?.persona_role || "",
    persona_tone: biz?.persona_tone || "",
    working_hours: biz?.working_hours || "",
    ballpark_pricing: biz?.ballpark_pricing || "",
    custom_instructions: biz?.custom_instructions || "",
  };
}

export function PersonaTab({
  activeBizId,
  activeBusiness,
  onRefresh,
  notify,
}: {
  activeBizId: string;
  activeBusiness?: BusinessProfile;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [form, setForm] = useState<PersonaFormState>(() => toPersonaForm(activeBusiness));

  useEffect(() => {
    setForm(toPersonaForm(activeBusiness));
  }, [activeBizId, activeBusiness?.name]);

  const handleSave = async () => {
    await api.updateBusinessPersona(activeBizId, form);
    await onRefresh();
    notify("Persona & knowledge saved");
  };

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[var(--accent-brass)]" />
          <CardTitle>Persona Studio — {activeBusiness?.name || activeBizId}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="persona-name">Persona Name</FieldLabel>
            <input
              id="persona-name"
              value={form.persona_name}
              onChange={(e) => setForm({ ...form, persona_name: e.target.value })}
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="persona-role">Role / Title</FieldLabel>
            <input
              id="persona-role"
              value={form.persona_role}
              onChange={(e) => setForm({ ...form, persona_role: e.target.value })}
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="persona-hours">Showroom Hours</FieldLabel>
            <input
              id="persona-hours"
              value={form.working_hours}
              onChange={(e) => setForm({ ...form, working_hours: e.target.value })}
              className={inputBaseClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="persona-tone">Personality &amp; Tone</FieldLabel>
            <input
              id="persona-tone"
              value={form.persona_tone}
              onChange={(e) => setForm({ ...form, persona_tone: e.target.value })}
              className={inputBaseClass}
            />
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="persona-pricing">Ballpark Pricing Guidance</FieldLabel>
          <textarea
            id="persona-pricing"
            rows={3}
            value={form.ballpark_pricing}
            onChange={(e) => setForm({ ...form, ballpark_pricing: e.target.value })}
            className={textareaBaseClass}
          />
        </div>
        <div>
          <FieldLabel htmlFor="persona-instructions">Custom Instructions</FieldLabel>
          <textarea
            id="persona-instructions"
            rows={3}
            value={form.custom_instructions}
            onChange={(e) => setForm({ ...form, custom_instructions: e.target.value })}
            className={textareaBaseClass}
          />
        </div>
        <Button variant="primary" onClick={handleSave}>
          Save Persona &amp; Knowledge
        </Button>
      </CardContent>
    </Card>
  );
}
