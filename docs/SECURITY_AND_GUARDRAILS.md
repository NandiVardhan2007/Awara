# Awara — Security, Guardrails & Whitelist Gate

---

## 1. Whitelist Gate (`db.py` & `webhook.py`)
- **Purpose**: Ensures automated AI replies, vision analysis, voice transcription, and lead logging only run for admin-approved phone numbers when strict mode is enabled (default: **ON**).
- **Phone Normalization**: Strips `@c.us` / `@lid` suffixes and non-digit characters, matching both full country-prefixed numbers (`919876543210`) and 10-digit local numbers (`9876543210`).
- **WhatsApp `@lid` Resolution**: Automatically resolves WhatsApp Linked IDs (`@lid`) to real phone JIDs via WAHA's `/api/{session}/lids` endpoint before checking the whitelist.

---

## 2. Input & Media Guardrails (`backend/app/guardrails.py`)
- **Prompt Injection Detection**: Blocks attempts to override system instructions or exfiltrate API keys/prompts, logging a `security_events` record and returning a safe deflection.
- **Untrusted Link Blocking**: Rejects external phishing/unknown URLs while allowing known showroom domains.
- **Media Size & Magic-Byte Validation**:
  - Enforces `MAX_IMAGE_BYTES` (8 MB) and `MAX_AUDIO_BYTES`.
  - Validates file headers (`validate_magic_bytes`) to reject disguised ZIP archives (`PK\x03\x04`), executables, or unsupported attachments.

---

## 3. Output Sanitization & Secret Hygiene
- `sanitize_output()` redacts accidental API key patterns (`gsk_...`, `AIza...`, etc.) before sending any reply.
- `.env` is excluded from Git via `.gitignore`; `.env.example` contains placeholder values only.
