# API Keys & 6-Account Rotation Guide

To keep the system cost-free using free developer tiers across your 6 Gmail accounts:

## Where to Create Free API Keys
1. **Groq** (`GROQ_API_KEYS`): `https://console.groq.com/keys` — Used for **Whisper STT + Language Detection** and **Llama 3.3 70B** fallback LLM.
2. **Google Gemini** (`GEMINI_API_KEYS`): `https://aistudio.google.com/apikey` — Primary **LLM Brain** (`gemini-2.5-flash`).
3. **NVIDIA NIM** (`NVIDIA_API_KEYS`): `https://build.nvidia.com/` — Secondary fallback **LLM**.
4. **Sarvam AI** (`SARVAM_API_KEYS`): `https://dashboard.sarvam.ai/` — Primary **Telugu & Hindi TTS** (`bulbul:v2`) + Indic STT fallback (`saarika:v2`).
5. **Cartesia** (`CARTESIA_API_KEYS`): `https://play.cartesia.ai/` — Primary **English TTS** (`sonic-2`).

## How Rotation Works (`backend/app/key_rotator.py`)
- Keys are rotated **round-robin** on every request.
- If a key returns `401`, `402`, `403`, or `429` (rate limit / quota exhausted), it is automatically placed on a **90-second cooldown** and the next healthy key is tried immediately.
- You can add keys either in `.env` (comma-separated) or live in the **Admin Panel → 6-Key Pool** tab (persisted in SQLite).
