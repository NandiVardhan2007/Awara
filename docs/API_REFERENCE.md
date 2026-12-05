# Awara — REST & Webhook API Reference

Base URL (local): `http://localhost:8000`

---

## Health

### `GET /health`
Returns service health.
```json
{ "status": "ok" }
```

---

## Webhooks

### `POST /webhook/waha`
Receives incoming WhatsApp `message` events from WAHA.
- Resolves `@lid` JIDs to `@c.us` phone numbers via WAHA `/api/{session}/lids`.
- Enforces **Whitelist Gate**: non-whitelisted numbers return `{"status": "ignored", "reason": "not_whitelisted"}`.
- Enforces **Guardrails**: blocks prompt injection, untrusted links, oversized media, and disguised archives.
- Handles:
  - **Voice notes (`ptt` / `audio`)**: STT → RAG/CAG/MAG + LLM → TTS (`.ogg`) → `sendVoice`.
  - **Room photos (`image`)**: Gemini Vision analysis → saves to MAG (`last_room_photo`) → catalog match → `sendText` + `sendImage`.
  - **Text**: LLM reply + optional catalog photo or branded PDF quote (`extract_quote_request`).

### `POST /webhook/missed-call`
Triggers an instant WhatsApp follow-up for a missed/declined call if the caller is whitelisted.
- **Body**: `{ "phone": "+919876543210", "caller_name": "Srinivas" }`
- **Response**: `{ "status": "sent", "chat_id": "919876543210@c.us", "reply": "..." }`

---

## Admin Studio APIs (`/api/admin`)

### Overview & Business Profiles
- `GET /api/admin/overview` — Returns `active_business`, `waha_status`, `waha_me`, `total_chats`, `total_leads`, `qualified_leads`, `upcoming_appointments`, `whitelist_enabled`, `whitelist_count`, `keys`, and `memory_stats`.
- `GET /api/admin/businesses` — Lists all configured showroom profiles and `active_id`.
- `POST /api/admin/businesses/active` — Body: `{ "business_id": "demo_studio" }`.
- `PUT /api/admin/businesses/{biz_id}` — Updates persona, tone, hours, pricing guidance, or custom instructions.

### WAHA Gateway
- `POST /api/admin/waha/start` — Starts/ensures the WAHA session.
- `GET /api/admin/waha/qr` — Returns `{ "qr": "data:image/png;base64,..." }` for WhatsApp linking.

### Live Chats & Takeover
- `GET /api/admin/chats` — Lists all chat threads ordered by `last_message_at DESC`.
- `GET /api/admin/chats/{chat_id}/messages` — Returns up to 100 messages for `chat_id`.
- `POST /api/admin/chats/{chat_id}/takeover` — Body: `{ "ai_enabled": false }` to pause AI for human takeover.
- `POST /api/admin/chats/{chat_id}/send` — Body: `{ "text": "..." }` sends a manual WhatsApp message.

### Leads CRM, Follow-Ups & Quotes
- `GET /api/admin/leads` — Lists all captured leads.
- `PATCH /api/admin/leads/{chat_id}` — Updates `status`, `notes`, or `site_visit_date`.
- `POST /api/admin/leads/{chat_id}/followup` — Generates and sends a personalized same-language WhatsApp follow-up (requires whitelisted number).
- `POST /api/admin/quotes/send` — Generates a branded A4 estimate PDF and sends it on WhatsApp.
  - **Body**: `{ "chat_id": "...", "customer_name": "...", "phone": "...", "service": "...", "area_sqft": 120, "rate_per_sqft": 125, "notes": "" }`
  - **Response**: `{ "status": "sent", "total": 15000.0, "pdf_base64": "..." }`
- `GET /api/admin/export/leads.csv` — Downloads leads as CSV.

### Appointments & Slot Availability
- `GET /api/admin/appointments` — Lists scheduled visits.
- `GET /api/admin/appointments/slots?date=Today` — Returns `{ "date": "Today", "available": [...], "booked": [...] }`.
- `POST /api/admin/appointments` — Creates a new appointment.
- `PATCH /api/admin/appointments/{appt_id}` — Updates `status`, `scheduled_date`, `scheduled_time`, or `notes`.
- `DELETE /api/admin/appointments/{appt_id}` — Deletes an appointment.
- `GET /api/admin/export/appointments.csv` — Downloads appointments as CSV.

### Whitelist Gate & History Reset
- `GET /api/admin/whitelist` — Returns `{ "enabled": true, "numbers": [...] }`.
- `POST /api/admin/whitelist/toggle` — Body: `{ "enabled": true | false }`.
- `POST /api/admin/whitelist` — Body: `{ "phone": "+91 98765 43210", "label": "Client" }`.
- `DELETE /api/admin/whitelist/{entry_id}` — Removes a whitelisted number.
- `POST /api/admin/history/clear` — Permanently clears `messages`, `chats`, `leads`, `appointments`, `cag_cache`, `mag_memories`, `security_events`, and `self_improvement_rules`.

### Memory (RAG · CAG · MAG · Lessons)
- `GET /api/admin/memory/stats` — Returns counts & CAG tokens saved.
- `GET /api/admin/memory/rag` / `POST /api/admin/memory/rag` / `DELETE /api/admin/memory/rag/{doc_id}`
- `GET /api/admin/memory/cag` / `DELETE /api/admin/memory/cag/{cache_id}`
- `GET /api/admin/memory/mag` / `POST /api/admin/memory/mag` / `DELETE /api/admin/memory/mag/{mem_id}`
- `GET /api/admin/memory/lessons` / `POST /api/admin/memory/lessons` / `DELETE /api/admin/memory/lessons/{rule_id}`

### Sandbox, Voice, Catalog & Keys
- `POST /api/admin/test-chat` — Body: `{ "message": "...", "language": null, "with_voice": true }`.
- `POST /api/admin/voice-turn` — Multipart form (`file`, `language`) for live browser mic STT → LLM → TTS.
- `GET /api/admin/catalog` — Lists curated catalog images served under `/catalog/*`.
- `POST /api/admin/catalog/redesign` — Multipart form (`file`, `prompt`, `language`) for Gemini Vision room analysis.
- `GET /api/admin/keys` / `POST /api/admin/keys` / `DELETE /api/admin/keys` — Manage multi-provider API key pools.
- `GET /api/admin/security` — Lists recent guardrail security events.

### Mobile Pairing & Sheets Sync
- `POST /api/admin/mobile/connect` — Starts tunnel (`ngrok` / `cloudflared` / `localhost.run` / `local-wifi`) and returns `{ "url": "...", "provider": "...", "qr_payload": "..." }`.
- `GET /api/admin/mobile/status` — Returns active mobile tunnel URL if running.
- `GET /api/admin/sheets/config` / `POST /api/admin/sheets/config` / `POST /api/admin/sheets/sync`
