

https://github.com/user-attachments/assets/d4267f9b-bd9e-4f09-a5f1-22ad194326a0

# Awara — Multilingual WhatsApp & Voice AI Concierge

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.12+](https://img.shields.io/badge/Python-3.12%2B-3776AB.svg)](backend/requirements.txt)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000.svg)](frontend/package.json)
[![Flutter](https://img.shields.io/badge/Flutter-Android-02569B.svg)](mobile/pubspec.yaml)

**Awara** is an open-source, self-hosted multilingual (**English, Hindi, Telugu, Hinglish & Tanglish**) WhatsApp & Voice AI concierge platform. It pairs a **FastAPI** intelligence backend with a **Next.js Admin Studio**, a **Flutter Android Owner App**, and a **React Showcase Website** ready for GitHub Pages.

- **Interactive Showcase & Docs (GitHub Pages):** https://nandivardhan2007.github.io/Awara/
- **Video Walkthrough (YouTube):** https://youtu.be/Q1lGAZ8tja0
- **Repository:** https://github.com/NandiVardhan2007/Awara

---

## Video Walkthrough

[![Watch Awara Video Walkthrough](assets/awara-poster.jpg)](https://nandivardhan2007.github.io/Awara/#walkthrough)

- **Watch Directly in Browser (MP4):** https://nandivardhan2007.github.io/Awara/#walkthrough
- **Download / Raw MP4:** [assets/awara-demo.mp4](assets/awara-demo.mp4) (`8.66 MB`, 1080p)
- **YouTube:** https://youtu.be/Q1lGAZ8tja0

---

## Table of Contents
- [Use Cases](#use-cases)
- [Architecture](#architecture)
- [WhatsApp Connection (WAHA & Alternatives)](#whatsapp-connection-waha--alternatives)
- [What Needs to Be Configured](#what-needs-to-be-configured)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Verification & Testing](#verification--testing)
- [Deploying the Showcase Website (GitHub Pages)](#deploying-the-showcase-website-github-pages)
- [License](#license)

---

## Use Cases

Awara is built as a customizable template (`backend/app/knowledge_base.py` + **Persona Studio** in the web UI) that adapts to any service or inquiry-driven business:

| Industry | How Awara Helps | Key Modules Used |
|---|---|---|
| **Retail & Showrooms** | Instant ballpark quotes from dimensions (`12x10 ft`), visual catalog matching, branded A4 PDF estimates, and showroom visits. | Area Calculator, Catalog Matcher, PDF Generator |
| **Clinics & Wellness** | Multilingual patient intake in English/Hindi/Telugu, slot-verified appointment booking, and Android owner notifications. | Language Detection, Slot Availability, Push Alerts |
| **Real Estate & Property** | Lead extraction (property type, budget, location), site-visit scheduling, and automatic Google Sheets CRM sync. | Lead Signal Extractor, Sheets Sync, Leads CRM |
| **Home Services & Trades** | Voice-note transcription in the field, quick area/rate estimates, and technician inspection booking. | Sarvam / Groq STT, Cartesia / Sarvam TTS |
| **Hospitality & Dining** | Instant FAQ answers from semantic cache (0 LLM tokens) and returning-guest preference recall. | CAG Semantic Cache, MAG Long-Term Memory |
| **Education & Coaching** | Course fee PDFs, multilingual parent Q&A, counseling slot booking, and instant Human Takeover for staff. | PDF Quotes, Human Takeover, RAG Knowledge Base |

---

## Architecture

```mermaid
flowchart TD
    User["WhatsApp Customer\n(Text · Voice .ogg · Room Photo)"] --> GW["WhatsApp Gateway (:3000)\nReference: Open-Source WAHA\nor Cloud API / Evolution / Twilio"]
    GW -->|Webhook| API["FastAPI Backend (:8000)"]

    subgraph Core["Processing & Guardrails"]
        WL["Whitelist Gate\n(@lid JID Resolver)"]
        GR["Security Guardrails\n(Injection · Links · Magic Bytes)"]
        VV["Voice & Vision Pipeline\n(Sarvam · Groq · Cartesia · Gemini)"]
        CA["Area Calculator & PDF Quotes"]
    end

    API --> WL --> GR --> VV --> CA

    subgraph Mem["SQLite + Hybrid Memory"]
        RAG["RAG\n(Catalog & Docs)"]
        CAG["CAG\n(0-Token Trigram Cache)"]
        MAG["MAG\n(Long-Term Customer Facts)"]
        CRM["Leads · Appointments · Slots"]
    end

    CA --> Mem
    Mem --> Studio["Next.js Admin Studio (:3001)\nInbox · CRM · Voice Sandbox · QR"]
    Mem --> Mobile["Flutter Android App\nChats · Leads · Schedule Alerts"]
    Mem --> Sheets["Google Sheets Sync\n(Optional Webhook)"]
```

### Core Capabilities
- **Same-Language Voice & Text**: Transcribes incoming voice notes via **Sarvam AI `saaras:v3`** (fallback: **Groq Whisper**) and replies with natural `.ogg` Opus voice notes via **Cartesia `sonic-3`** / **Sarvam `bulbul:v3`**.
- **RAG · CAG · MAG Memory**:
  - **RAG** (`rag_documents`): Retrieves your business catalog, materials, and FAQ chunks.
  - **CAG** (`cag_cache`): Hybrid token + character-trigram semantic cache for zero-token instant replies on repeat questions.
  - **MAG** (`mag_memories`): Remembers customer preferences and **Gemini Vision** room/photo analyses across conversations.
- **Defense-in-Depth Guardrails**:
  - **Whitelist Gate**: Only approved phone numbers receive automated replies when enabled.
  - **Prompt-Injection Shield & Untrusted-Link Blocker**: Filters adversarial prompts and external phishing URLs.
  - **Magic-Byte Media Validation**: Blocks disguised ZIP bombs, executables, and HTML/SVG payloads.
  - **Secret Redaction**: Strips accidental API keys from outbound responses.
- **Multi-Key Pool Rotation**: Round-robin key rotation with automatic cooldown on `429` rate limits across Gemini, Groq, NVIDIA NIM, Sarvam AI, and Cartesia.

---

## WhatsApp Connection (WAHA & Alternatives)

This repository uses the open-source **[WAHA](https://github.com/devlikeapro/waha)** server (`waha/`) as its reference WhatsApp gateway so you can link a WhatsApp number locally via QR code with zero Meta verification friction.

However, **you are not locked into WAHA**. All gateway-specific calls are isolated in two files:
- [`backend/app/waha_client.py`](backend/app/waha_client.py) — Outbound `send_text`, `send_voice`, `send_file`, and `@lid` JID resolution.
- [`backend/app/routers/webhook.py`](backend/app/routers/webhook.py) — Inbound webhook payload parsing.

You can swap in **Official WhatsApp Cloud API**, **Evolution API**, **Twilio WhatsApp**, or a custom **Baileys** service by adapting those two modules while keeping the rest of the AI, memory, Studio, and Android stack unchanged.

---

## What Needs to Be Configured

Copy `.env.example` to `.env` (never commit `.env`—it is gitignored):

| Variable / Area | Required | Purpose | Where to Configure |
|---|---|---|---|
| `GEMINI_API_KEYS` / `GROQ_API_KEYS` / `NVIDIA_API_KEYS` | Yes (at least 1) | Comma-separated LLM key pools with automatic rotation & cooldown. | `.env` or **AI Quota & Keys** tab |
| `SARVAM_API_KEYS` / `CARTESIA_API_KEYS` | For Voice | Speech-to-Text (STT) and Text-to-Speech (TTS) for `.ogg` voice notes. | `.env` or **AI Quota & Keys** tab |
| `WAHA_BASE_URL`, `WAHA_API_KEY`, `WAHA_SESSION` | Yes | Connects backend to the open-source WAHA server (or your custom gateway). | `.env` & `waha/.env` |
| `ACTIVE_BUSINESS_ID` | Yes | Selects the active business profile (`demo_studio` by default). | `.env` & `backend/app/knowledge_base.py` |
| `ADMIN_API_TOKEN`, `WAHA_WEBHOOK_SECRET` | Recommended | Protects `/api/admin/*` and `/webhook/*` endpoints in production. | `.env` |
| `GOOGLE_SHEETS_WEBHOOK_URL` | Optional | Pushes qualified leads to Google Sheets via Apps Script. | `.env` ([setup guide](docs/04-google-sheets-setup.md)) |

---

## Quick Start

### Prerequisites
- **Python 3.12+**
- **Node.js 20+** & `npm`
- **ffmpeg** in `PATH` (for `.ogg` Opus voice-note conversion)
- **Flutter SDK** (optional, only if building the Android app)

### 1. Clone & Configure
```powershell
git clone https://github.com/NandiVardhan2007/Awara.git
cd Awara
copy .env.example .env
```
Open `.env` and add at least one `GEMINI_API_KEYS` or `GROQ_API_KEYS`.

### 2. One-Click Launch (Windows)
Run `.\start.bat` (or double-click `start.bat`) to start:
1. Open-source **WAHA** gateway on `http://localhost:3000`
2. **FastAPI Backend** on `http://localhost:8000`
3. **Next.js Admin Studio** on `http://localhost:3001`

### 3. Manual Launch (Any OS)
```powershell
# Backend
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000

# Admin Studio
cd frontend
npm install
npm run dev

# Showcase Website (optional local preview)
cd website
npm install
npm run dev
```

### 4. First-Run Setup in Admin Studio
1. Open `http://localhost:3001` → **Overview** → click **Start / Refresh QR** to link WhatsApp.
2. Open **Whitelist Gate** → add your test phone number(s).
3. Open **Persona Studio** & **RAG · CAG · MAG** → customize your business profile and catalog.
4. Click **Connect to Mobile** in the header to pair the Flutter Android app via QR code.

---

## Project Structure

```text
Awara/
├── backend/                  # FastAPI + SQLite + RAG/CAG/MAG + Voice/Vision + Guardrails
├── frontend/                 # Next.js 15 Admin Studio (:3001)
├── website/                  # Standalone React + Vite Showcase Website (GitHub Pages)
├── mobile/                   # Flutter Android Owner App
├── waha/                     # Open-source WAHA WhatsApp gateway (Apache-2.0)
├── docs/                     # Architecture, API reference, schema, and security docs
├── .github/workflows/        # GitHub Actions workflow for GitHub Pages deployment
├── start.bat                 # One-click Windows launcher
├── LICENSE                   # MIT License
└── .env.example              # Environment configuration template
```

---

## Verification & Testing

```powershell
# Backend tests (pytest)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Admin Studio build
cd frontend
npm run build

# Showcase Website build
cd website
npm run build

# Android app tests
cd mobile
flutter test
```

---

## Deploying the Showcase Website (GitHub Pages)

The `website/` directory is a standalone React + Vite application configured with `base: "/Awara/"` and a ready-to-use workflow at [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml):

1. Push this repository to `https://github.com/NandiVardhan2007/Awara.git` on branch `main`.
2. In GitHub: **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
3. Every push to `main` touching `website/` automatically builds and publishes to `https://nandivardhan2007.github.io/Awara/`.

---

## Documentation
- [API Reference](docs/API_REFERENCE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Mobile App Guide](docs/MOBILE_APP_GUIDE.md)
- [Security & Guardrails](docs/SECURITY_AND_GUARDRAILS.md)
- [Architecture & Stack](docs/02-architecture-and-stack.md)
- [API Keys & Rotation](docs/03-api-keys-and-rotation.md)
- [Google Sheets Setup](docs/04-google-sheets-setup.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## License
This project is licensed under the [MIT License](LICENSE). Third-party components such as `waha/` retain their respective licenses (see `waha/LICENSE`).
