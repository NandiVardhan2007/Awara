"""Room Photo Vision Analysis (Gemini Multimodal) for tailored interior recommendations."""

from __future__ import annotations

import base64
import json

import httpx

from .key_rotator import KeyRotatorRegistry


async def analyze_room_with_gemini(
    image_bytes: bytes,
    mimetype: str,
    user_caption: str,
    language: str,
    registry: KeyRotatorRegistry,
) -> dict[str, str]:
    """Analyze a customer's room photo in detail using Gemini Vision."""
    pool = registry.get_pool("gemini")
    b64 = base64.b64encode(image_bytes).decode("ascii")
    lang_name = {"te": "Telugu", "hi": "Hindi", "en": "English"}.get(language, "English")

    prompt = f"""You are a senior interior designer inspecting a customer's room photo.
Customer request: "{user_caption or 'Suggest a modern interior upgrade for this room'}"

Respond strictly in valid JSON with 2 keys:
1. "analysis": A concise 2-sentence description of the current room (walls, windows, ceiling, lighting, furniture/cabinets, colors).
2. "recommendation": A warm, helpful 2-3 sentence reply to the customer in {lang_name} explaining what we see in their photo and the best interior options (blinds, curtains, modular woodwork, false ceiling, or wallpapers) for their space.
"""

    for _ in range(max(1, len(pool.slots))):
        slot = pool.next_key()
        if not slot:
            break
        try:
            async with httpx.AsyncClient(timeout=40.0) as client:
                resp = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key={slot.key}",
                    json={
                        "contents": [
                            {
                                "role": "user",
                                "parts": [
                                    {"text": prompt},
                                    {"inlineData": {"mimeType": mimetype or "image/jpeg", "data": b64}},
                                ],
                            }
                        ],
                        "generationConfig": {
                            "temperature": 0.4,
                            "maxOutputTokens": 700,
                            "responseMimeType": "application/json",
                        },
                    },
                )
            if resp.status_code in (401, 403, 429):
                pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                continue
            resp.raise_for_status()
            data = resp.json()
            tokens = int(data.get("usageMetadata", {}).get("totalTokenCount") or 0)
            pool.record_usage(slot.key, units=tokens, headers=resp.headers)
            text = "".join(
                p.get("text", "")
                for p in (data.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
            ).strip()
            if text.startswith("```"):
                text = text.split("\n", 1)[-1]
                if text.endswith("```"):
                    text = text[:-3]
                text = text.strip()
            parsed = json.loads(text)
            return {
                "analysis": parsed.get("analysis", ""),
                "recommendation": parsed.get("recommendation", "Thanks for sharing your room photo! Here are our top interior recommendations for your space."),
                "provider": f"gemini:vision ({slot.masked})",
            }
        except Exception as exc:
            pool.mark_error(slot.key, str(exc), cooldown_sec=30)

    return {
        "analysis": "Room photo received.",
        "recommendation": "Thanks for sharing your room photo! We can suggest matching blinds, curtains, modular woodwork, or false ceiling options — let us know when we can schedule a free site measurement.",
        "provider": "fallback:vision",
    }
