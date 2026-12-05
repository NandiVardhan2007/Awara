"""Multi-provider LLM orchestrator (Gemini -> Groq -> NVIDIA NIM) with key rotation & lead extraction."""

from __future__ import annotations

import json
import re
from typing import Any, Tuple

import httpx

from .key_rotator import KeyRotatorRegistry
from .knowledge_base import build_system_prompt


def detect_text_language(text: str) -> str:
    """Fast Unicode-script language detector for Telugu, Devanagari (Hindi), or English."""
    if any("\u0C00" <= ch <= "\u0C7F" for ch in text):
        return "te"
    if any("\u0900" <= ch <= "\u097F" for ch in text):
        return "hi"
    return "en"


_TELUGU_ROMAN_WORDS = {"entha", "kavali", "ekkada", "cheppandi", "anna", "andi", "nenu", "meeru", "undi", "rate", "cost"}
_HINDI_ROMAN_WORDS = {"kitna", "kitne", "chahiye", "kahan", "bhaiya", "karna", "hai", "aap", "batao", "rate"}


def detect_romanized_hint(text: str) -> str | None:
    """Detect Tanglish (Romanized Telugu) or Hinglish (Romanized Hindi) phrasing."""
    tokens = set(re.findall(r"[a-z]+", text.lower()))
    te_hits = len(tokens & (_TELUGU_ROMAN_WORDS - {"rate", "cost"}))
    hi_hits = len(tokens & (_HINDI_ROMAN_WORDS - {"rate"}))
    if te_hits >= 2 or (te_hits >= 1 and ("anna" in tokens or "andi" in tokens or "entha" in tokens or "kavali" in tokens)):
        return "te-roman"
    if hi_hits >= 2 or (hi_hits >= 1 and ("chahiye" in tokens or "kitna" in tokens or "kitne" in tokens or "bhaiya" in tokens)):
        return "hi-roman"
    return None


def extract_quote_request(text: str) -> dict[str, Any] | None:
    """Detect explicit quote/estimate requests with sq.ft area (e.g. 'quote for 120 sqft roller blinds')."""
    lower = text.lower()
    if not any(w in lower for w in ("quote", "estimate", "quotation", "pdf", "bill", "calculation")):
        return None
    area_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:sq\.?\s*ft|sqft|sft)", lower)
    if not area_match:
        return None
    area = float(area_match.group(1))
    if area <= 0 or area > 50000:
        return None

    service_rates = [
        ("zebra", "Zebra / Day-Night Blinds", 180.0),
        ("roller", "Roller Window Blinds", 125.0),
        ("blind", "Window Blinds", 120.0),
        ("curtain", "Designer Curtains", 160.0),
        ("wallpaper", "3D / Non-Woven Wallpaper", 75.0),
        ("ceiling", "Gypsum / POP False Ceiling", 105.0),
        ("kitchen", "Modular Kitchen (BWP Ply)", 1650.0),
        ("wardrobe", "Custom Modular Wardrobe", 1450.0),
        ("floor", "SPC / Wooden Flooring", 140.0),
    ]
    for kw, label, default_rate in service_rates:
        if kw in lower:
            return {"service": label, "area_sqft": area, "rate_per_sqft": default_rate}
    return {"service": "Custom Interior Work", "area_sqft": area, "rate_per_sqft": 150.0}


def estimate_room_dimensions_context(text: str) -> str:
    """Detect WxH feet dimensions or sq.ft and compute a rough cost range for the AI."""
    lower = text.lower()
    dim = re.search(r"(\d+(?:\.\d+)?)\s*(?:x|\*|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet)?", lower)
    sqft_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:sq\.?\s*ft|sqft|sft)", lower)
    area = 0.0
    if dim:
        area = float(dim.group(1)) * float(dim.group(2))
    elif sqft_m:
        area = float(sqft_m.group(1))
    if area <= 0 or area > 50000:
        return ""
    if "blind" in lower or "zebra" in lower or "roller" in lower:
        return f"AREA CALCULATION TOOL: {area:g} sq.ft of blinds ≈ Rs {area*85:,.0f} to Rs {area*220:,.0f} depending on fabric."
    if "wallpaper" in lower:
        return f"AREA CALCULATION TOOL: {area:g} sq.ft of wallpaper ≈ Rs {area*65:,.0f} to Rs {area*120:,.0f} installed."
    if "ceiling" in lower or "pop" in lower or "gypsum" in lower:
        return f"AREA CALCULATION TOOL: {area:g} sq.ft of false ceiling ≈ Rs {area*85:,.0f} to Rs {area*160:,.0f}."
    if "floor" in lower:
        return f"AREA CALCULATION TOOL: {area:g} sq.ft of flooring ≈ Rs {area*110:,.0f} to Rs {area*180:,.0f}."
    return f"AREA CALCULATION TOOL: Detected area = {area:g} sq.ft."


def extract_lead_signals(text: str) -> dict[str, str]:
    """Lightweight regex extraction for lead fields."""
    lower = text.lower()
    signals: dict[str, str] = {}

    for bhk in ("1bhk", "2bhk", "3bhk", "4bhk", "villa", "duplex", "office", "showroom", "shop"):
        if re.search(rf"\b{bhk}\b", lower):
            signals["property_type"] = bhk.upper()
            break

    services = []
    for kw, label in [
        ("kitchen", "Modular Kitchen"),
        ("wardrobe", "Wardrobes"),
        ("curtain", "Curtains"),
        ("blind", "Window Blinds"),
        ("wallpaper", "Wallpapers"),
        ("ceiling", "False Ceiling"),
        ("sofa", "Sofa / Upholstery"),
        ("floor", "Flooring"),
        ("grill", "Invisible Grills"),
        ("full", "Full Home Interiors"),
    ]:
        if kw in lower:
            services.append(label)
    if services:
        signals["service_needed"] = ", ".join(services)

    for area in (
        "downtown",
        "midtown",
        "uptown",
        "main street",
        "westside",
        "eastside",
        "northside",
        "southside",
    ):
        if area in lower:
            signals["location"] = area.title()
            break
    if "location" not in signals:
        loc_match = re.search(r"\b(?:in|at|near)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b", text)
        if loc_match:
            signals["location"] = loc_match.group(1)

    budget_match = re.search(r"(\d+(?:\.\d+)?\s*(?:lakh|lakhs|k|cr|crore|rs|₹))", lower)
    if budget_match:
        signals["budget_range"] = budget_match.group(1)

    if any(w in lower for w in ("visit", "measurement", "tomorrow", "today", "book", "appointment", "రేపు", "ఈరోజు", "कल", "आज")):
        signals["status"] = "visit_booked"
    elif signals:
        signals["status"] = "qualified"

    if any(w in lower for w in ("tomorrow", "రేపు", "कल")):
        signals["scheduled_date"] = "Tomorrow"
    elif any(w in lower for w in ("today", "ఈరోజు", "आज")):
        signals["scheduled_date"] = "Today"

    time_match = re.search(r"\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b", lower)
    if time_match:
        signals["scheduled_time"] = time_match.group(1).upper()
    elif "morning" in lower:
        signals["scheduled_time"] = "Morning"
    elif "evening" in lower:
        signals["scheduled_time"] = "Evening"

    if "showroom" in lower:
        signals["visit_type"] = "showroom_visit"
    elif signals.get("status") == "visit_booked":
        signals["visit_type"] = "site_visit"

    return signals


class AIAgent:
    def __init__(self, registry: KeyRotatorRegistry):
        self.registry = registry

    async def generate_reply(
        self,
        profile: dict[str, Any],
        history: list[dict[str, Any]],
        user_text: str,
        language: str,
        is_voice: bool = False,
        chat_id: str = "",
        memory_rag: Any = None,
        image_attached: bool = False,
        extra_context: str = "",
    ) -> Tuple[str, str]:
        """Returns (reply_text, provider_used) with CAG -> RAG + MAG -> LLM."""
        biz_id = profile.get("id", "demo_studio")
        roman_hint = detect_romanized_hint(user_text) if language == "en" else None
        area_ctx = estimate_room_dimensions_context(user_text)
        has_dynamic_ctx = bool(extra_context or area_ctx)

        # 1. CAG: Check semantic/exact cache when no deep multi-turn or dynamic context is required
        if memory_rag is not None and len(history) <= 1 and not roman_hint and not has_dynamic_ctx:
            cached = memory_rag.lookup_cag(biz_id, language, user_text)
            if cached:
                return cached["reply_text"], f"cag:cache (sim={cached['similarity']})"

        # 2. RAG + MAG + Self-Improvement Lessons
        rag_chunks = memory_rag.retrieve_rag(biz_id, user_text, top_k=2) if memory_rag else []
        mag_facts = memory_rag.get_mag_memories(chat_id) if (memory_rag and chat_id) else []
        lessons = memory_rag.list_lessons(biz_id) if memory_rag else []

        system_prompt = build_system_prompt(
            profile,
            language,
            is_voice=is_voice,
            rag_chunks=rag_chunks,
            mag_facts=mag_facts,
            lessons=lessons,
            image_attached=image_attached,
        )
        if roman_hint == "te-roman":
            system_prompt += "\nLANGUAGE STYLE: The customer wrote in Tanglish (Romanized Telugu). Reply warmly in natural conversational Tanglish/Telugu-English mix."
        elif roman_hint == "hi-roman":
            system_prompt += "\nLANGUAGE STYLE: The customer wrote in Hinglish (Romanized Hindi). Reply warmly in natural conversational Hinglish."
        combined_extra = "\n".join(p for p in (extra_context, area_ctx) if p)
        if combined_extra:
            system_prompt += f"\nLIVE STUDIO CONTEXT:\n{combined_extra}"
        messages = self._format_history(history, user_text)

        # 3. Try Google Gemini (AI Studio free tier)
        reply, prov = await self._try_gemini(system_prompt, messages)
        if reply:
            if memory_rag is not None and len(history) <= 1 and not has_dynamic_ctx:
                memory_rag.store_cag(biz_id, language, user_text, reply)
            return reply, prov

        # 4. Try Groq (GPT-OSS-120B free tier)
        reply, prov = await self._try_openai_compatible(
            provider="groq",
            url="https://api.groq.com/openai/v1/chat/completions",
            model="openai/gpt-oss-120b",
            system_prompt=system_prompt,
            messages=messages,
        )
        if reply:
            if memory_rag is not None and len(history) <= 1 and not has_dynamic_ctx:
                memory_rag.store_cag(biz_id, language, user_text, reply)
            return reply, prov

        # 5. Try NVIDIA NIM
        reply, prov = await self._try_openai_compatible(
            provider="nvidia",
            url="https://integrate.api.nvidia.com/v1/chat/completions",
            model="meta/llama-3.3-70b-instruct",
            system_prompt=system_prompt,
            messages=messages,
        )
        if reply:
            if memory_rag is not None and len(history) <= 1:
                memory_rag.store_cag(biz_id, language, user_text, reply)
            return reply, prov

        raise RuntimeError("All LLM providers (Gemini, Groq, NVIDIA) are unavailable or out of quota.")

    @staticmethod
    def _format_history(history: list[dict[str, Any]], user_text: str) -> list[dict[str, str]]:
        msgs: list[dict[str, str]] = []
        for item in history[-8:]:
            role = "user" if item.get("direction") == "inbound" else "assistant"
            content = (item.get("text_content") or "").strip()
            if content:
                msgs.append({"role": role, "content": content})
        if not msgs or msgs[-1]["content"] != user_text:
            msgs.append({"role": "user", "content": user_text})
        return msgs

    async def _try_gemini(self, system_prompt: str, messages: list[dict[str, str]]) -> Tuple[str | None, str]:
        pool = self.registry.get_pool("gemini")
        contents = [
            {
                "role": "user" if m["role"] == "user" else "model",
                "parts": [{"text": m["content"]}],
            }
            for m in messages
        ]
        for _ in range(max(1, len(pool.slots))):
            slot = pool.next_key()
            if not slot:
                break
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key={slot.key}",
                        json={
                            "system_instruction": {"parts": [{"text": system_prompt}]},
                            "contents": contents,
                            "generationConfig": {"temperature": 0.75, "maxOutputTokens": 500},
                        },
                    )
                if resp.status_code in (401, 403, 429):
                    pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                    continue
                resp.raise_for_status()
                data = resp.json()
                tokens = int(data.get("usageMetadata", {}).get("totalTokenCount") or 0)
                pool.record_usage(slot.key, units=tokens, headers=resp.headers)
                candidates = data.get("candidates") or []
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts") or []
                    text = "".join(p.get("text", "") for p in parts).strip()
                    if text:
                        return text, f"gemini:3.5-flash-lite ({slot.masked})"
            except Exception as exc:
                pool.mark_error(slot.key, str(exc), cooldown_sec=30)
        return None, ""

    async def _try_openai_compatible(
        self,
        provider: str,
        url: str,
        model: str,
        system_prompt: str,
        messages: list[dict[str, str]],
    ) -> Tuple[str | None, str]:
        pool = self.registry.get_pool(provider)
        payload_msgs = [{"role": "system", "content": system_prompt}] + messages
        for _ in range(max(1, len(pool.slots))):
            slot = pool.next_key()
            if not slot:
                break
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        url,
                        headers={
                            "Authorization": f"Bearer {slot.key}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model,
                            "messages": payload_msgs,
                            "temperature": 0.75,
                            "max_tokens": 500,
                        },
                    )
                if resp.status_code in (401, 402, 429):
                    pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                    continue
                resp.raise_for_status()
                data = resp.json()
                tokens = int(data.get("usage", {}).get("total_tokens") or 0)
                pool.record_usage(slot.key, units=tokens, headers=resp.headers)
                choices = data.get("choices") or []
                if choices:
                    text = (choices[0].get("message", {}).get("content") or "").strip()
                    if text:
                        return text, f"{provider}:{model} ({slot.masked})"
            except Exception as exc:
                pool.mark_error(slot.key, str(exc), cooldown_sec=30)
        return None, ""
