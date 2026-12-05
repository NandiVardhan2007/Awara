# Changelog

All notable changes to **Awara** are documented in this file.

## [1.2.0] — 2026-12-02
### Added
- **Awara Brand Identity**: Rebranded the web dashboard, backend, documentation, launcher, and Android app (`com.awara.app`).
- **Android Owner App (`mobile/`)**: Flutter app with Apple-inspired UI, 5 tabs (*Atelier*, *Chats*, *Leads*, *Schedule*, *Settings*), local schedule notifications, configurable Backend URL, and camera QR scanner.
- **Connect to Mobile QR Pairing**: `POST /api/admin/mobile/connect` + QR modal in the Web Studio (`qrcode.react`).
- **One-Click Launcher (`start.bat`)**: Starts WAHA, FastAPI backend, Next.js frontend, and opens `http://localhost:3001`.
- **Full Documentation Suite**: Added `docs/API_REFERENCE.md`, `docs/DATABASE_SCHEMA.md`, `docs/MOBILE_APP_GUIDE.md`, `docs/SECURITY_AND_GUARDRAILS.md`, `CONTRIBUTING.md`, and `CHANGELOG.md`.

## [1.1.0] — 2026-12-02
### Added
- **Whitelist Gate & `@lid` Resolution**: Strict phone-number allowlist with ON/OFF toggle, search, and WAHA `@lid` → phone resolution.
- **Sidebar Web Redesign**: Replaced top tab bar with grouped obsidian-and-brass sidebar navigation and dedicated **Whitelist Gate** view.
- **Branded PDF Quote Generator**: Pure-Python A4 estimate PDFs sent automatically on WhatsApp or from Leads CRM.
- **Appointment Slot Availability**: Live time-slot conflict checking (`GET /api/admin/appointments/slots`).
- **Free Live Browser Voice Call**: Real-time microphone STT → LLM → TTS turn (`POST /api/admin/voice-turn`) in Voice Sandbox.
- **Smart Context Tools**: Tanglish/Hinglish detection, room-photo MAG memory, hybrid trigram CAG, dimension cost calculator, BNI partner referrals, and `POST /webhook/missed-call`.

## [1.0.0] — Initial Release
- Multilingual WhatsApp & Voice AI (`te` / `hi` / `en`) via WAHA, Sarvam AI, Groq, Gemini, NVIDIA NIM, and Cartesia.
- Multi-key rotation pools, RAG/CAG/MAG memory, Gemini Vision room analyzer, Leads CRM, Google Sheets sync, and security guardrails.
