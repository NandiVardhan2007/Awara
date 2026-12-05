# Architecture & Cost-Free / Multi-Key Stack Plan

## 1. WhatsApp Layer — WAHA Lite (Node.js + Baileys)
- **Lightweight Node.js Gateway (`waha/`)**: Runs natively on Node.js using `@whiskeysockets/baileys` (no Docker or Chromium required), exposing WAHA-compatible REST APIs and webhooks on `localhost:3000`.
- **Voice Handling**:
  - Incoming WhatsApp voice notes arrive as `.ogg` (Opus) media URLs via WAHA webhook (`message`).
  - Outgoing voice replies are converted to `.ogg` (Opus) / `.mp3` and sent via WAHA `POST /api/sendVoice` so they appear as native WhatsApp playable voice notes.

---

## 2. Voice & AI Stack Comparison (Cost-Free / Free-Tier Optimized)

| Layer | Best Option(s) | Why | Free Tier & 6-Account Rotation |
|---|---|---|---|
| **STT + Language Detection** | **Groq Whisper (`whisper-large-v3-turbo`)** | Ultra-fast (<1s), auto-detects **Telugu, Hindi, English**, handles code-switching well. | Free developer tier per Gmail account; 6x capacity with key rotation. |
| **STT (Indic Backup)** | **Sarvam AI (`saarika` / `saaras`)** | Purpose-built for Indian accents & Tanglish/Hinglish. | ₹100–₹1,000 free credits per account. |
| **LLM (Agent Brain)** | **Google Gemini (AI Studio)** + **Groq (`llama-3.3-70b-versatile`)** + **NVIDIA NIM** | Strong reasoning, tool calling (lead capture, slot booking, price estimation), multilingual output in Telugu/Hindi/English. | All 3 offer free developer tiers; rotating 6 Gmail keys across providers gives high uptime and near-zero cost. |
| **TTS (Telugu & Hindi)** | **Sarvam AI (`bulbul`)** | **Best-in-class for Telugu & Hindi**; natural regional pronunciation. | Free credits per account (multi-key pool supported). |
| **TTS (English / Low-Latency)** | **Cartesia (`sonic`)** | ~90–120ms ultra-low latency, expressive natural English & Hindi voices. | ~20,000 free credits/mo per account (~20 mins/mo × 6 = ~120 mins/mo). |
| **TTS (English Alt)** | **Rime AI (`mist` / `coda`)** | $50/mo free tier (no card required). Great for English, limited Telugu. | $50/mo per account. |

### Recommended Routing Logic
1. **Message arrives via WAHA webhook**:
   - **If `hasMedia` & voice/audio (`ptt` / `audio`)**:
     1. Download `.ogg` from WAHA.
     2. Transcribe + detect language (`te`, `hi`, `en`) via **Groq Whisper** (rotating key pool).
     3. Run **AI Agent (Gemini / Groq)** with business knowledge base + conversation memory, instructing it to reply in the **detected language**.
     4. Synthesize voice reply:
        - `te` (Telugu) or `hi` (Hindi) → **Sarvam AI TTS** (fallback: Cartesia for `hi`).
        - `en` (English) → **Cartesia Sonic** (fallback: Rime / Sarvam).
     5. Convert audio to WhatsApp-compatible `.ogg` (Opus) via `ffmpeg` and send via WAHA `sendVoice`.
   - **If normal text**:
     1. Run **AI Agent** in the user's language.
     2. Reply via WAHA `sendText` (plus `sendImage` / `sendFile` if user asks for catalog/portfolio).

---

## 3. Key Rotation & Quota Manager
- Store API keys in `.env` / encrypted Admin Panel DB as pools per provider (`GEMINI_KEYS`, `GROQ_KEYS`, `NVIDIA_KEYS`, `SARVAM_KEYS`, `CARTESIA_KEYS`, `RIME_KEYS`).
- Round-robin + automatic failover on `429 Rate Limit` or `402 Quota Exhausted` with cooldown tracking, visible in the Admin Panel.

---

## 4. Admin Panel Features
- **WhatsApp Connection**: QR code pairing & session status via WAHA API.
- **Live Inbox & Human Takeover**: View chats, listen to voice notes, toggle AI Auto-Reply ON/OFF per contact.
- **Leads & Site Visits CRM**: Auto-extracted leads (Name, Phone, Language, Property Type, Service, Budget, Status).
- **Knowledge Base**: Edit services, pricing ranges, business address, and catalog items.
- **API Key Pool Monitor**: Live usage, active key index, and rate-limit/error counts per provider.
