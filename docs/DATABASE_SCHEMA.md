# Awara — SQLite Database Schema

Database file: `backend/data/agent.db` (configured via `DATABASE_PATH` in `.env`, managed by `backend/app/db.py`).

---

## Tables

| Table | Purpose |
|---|---|
| `chats` | WhatsApp threads (`chat_id` PK, `contact_name`, `phone`, `language`, `ai_enabled`, `last_message_at`) |
| `messages` | Inbound & outbound text, voice, image, and PDF quote logs (`chat_id`, `direction`, `msg_type`, `language`, `text_content`, `audio_path`, `provider_info`, `created_at`) |
| `leads` | Auto-extracted CRM records (`chat_id` UNIQUE, `name`, `phone`, `language`, `property_type`, `service_needed`, `budget_range`, `location`, `site_visit_date`, `status`, `notes`, `updated_at`) |
| `appointments` | Scheduled site & showroom visits (`chat_id`, `customer_name`, `phone`, `business_id`, `visit_type`, `location`, `service_needed`, `scheduled_date`, `scheduled_time`, `status`, `notes`) |
| `whitelist` | Allowed phone numbers (`id` PK, `phone` UNIQUE normalized digits, `label`, `created_at`) |
| `settings_kv` | JSON key-value config (`active_business_id`, `whitelist_enabled`, `business_profiles`, `extra_keys`, `google_sheets_webhook_url`) |
| `rag_documents` | Indexed showroom catalog & material knowledge (`business_id`, `title`, `category`, `content`) |
| `cag_cache` | Semantic reply cache (`business_id`, `language`, `query_text`, `normalized_query`, `reply_text`, `hits`, `tokens_saved`) |
| `mag_memories` | Long-term per-customer facts including room photo analyses (`chat_id`, `fact_key`, `fact_value`, `source`, UNIQUE(`chat_id`, `fact_key`)) |
| `self_improvement_rules` | Showroom guidelines learned from feedback or added manually (`business_id`, `rule_text`, `source`) |
| `security_events` | Guardrail audit log (`chat_id`, `event_type`, `detail`, `created_at`) |

---

## Resetting Conversation History
Use **Whitelist Gate → Clear All History** in the Web Studio or `POST /api/admin/history/clear`. This clears `messages`, `chats`, `leads`, `appointments`, `cag_cache`, `mag_memories`, `security_events`, and `self_improvement_rules` while preserving `whitelist`, `rag_documents`, and `settings_kv`.
