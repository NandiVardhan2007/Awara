"""SQLite persistence layer for chats, messages, leads, business profiles, and key storage."""

from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path
from typing import Any


def normalize_phone(raw: str) -> str:
    """Strip WhatsApp JID suffixes and non-digit characters."""
    base = (raw or "").split("@")[0]
    return re.sub(r"\D", "", base)


class Database:
    def __init__(self, db_path: str):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False, timeout=5.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS chats (
                    chat_id TEXT PRIMARY KEY,
                    contact_name TEXT DEFAULT '',
                    phone TEXT DEFAULT '',
                    language TEXT DEFAULT 'en',
                    ai_enabled INTEGER DEFAULT 1,
                    last_message_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    chat_id TEXT NOT NULL,
                    direction TEXT NOT NULL, -- 'inbound' | 'outbound'
                    msg_type TEXT NOT NULL,  -- 'text' | 'voice'
                    language TEXT DEFAULT 'en',
                    text_content TEXT DEFAULT '',
                    audio_path TEXT DEFAULT '',
                    provider_info TEXT DEFAULT '',
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS leads (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    chat_id TEXT UNIQUE NOT NULL,
                    name TEXT DEFAULT '',
                    phone TEXT DEFAULT '',
                    language TEXT DEFAULT 'en',
                    property_type TEXT DEFAULT '',
                    service_needed TEXT DEFAULT '',
                    budget_range TEXT DEFAULT '',
                    location TEXT DEFAULT '',
                    site_visit_date TEXT DEFAULT '',
                    status TEXT DEFAULT 'new', -- new | qualified | visit_booked | quoted | won
                    notes TEXT DEFAULT '',
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS settings_kv (
                    k TEXT PRIMARY KEY,
                    v TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS rag_documents (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    business_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    category TEXT DEFAULT 'catalog',
                    content TEXT NOT NULL,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS cag_cache (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    business_id TEXT NOT NULL,
                    language TEXT NOT NULL,
                    query_text TEXT NOT NULL,
                    normalized_query TEXT NOT NULL,
                    reply_text TEXT NOT NULL,
                    hits INTEGER DEFAULT 0,
                    tokens_saved INTEGER DEFAULT 0,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS mag_memories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    chat_id TEXT NOT NULL,
                    fact_key TEXT NOT NULL,
                    fact_value TEXT NOT NULL,
                    source TEXT DEFAULT 'auto',
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(chat_id, fact_key)
                );

                CREATE TABLE IF NOT EXISTS appointments (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    chat_id TEXT DEFAULT '',
                    customer_name TEXT DEFAULT '',
                    phone TEXT DEFAULT '',
                    business_id TEXT DEFAULT 'demo_studio',
                    visit_type TEXT DEFAULT 'site_visit',
                    location TEXT DEFAULT '',
                    service_needed TEXT DEFAULT '',
                    scheduled_date TEXT DEFAULT '',
                    scheduled_time TEXT DEFAULT '',
                    status TEXT DEFAULT 'pending',
                    notes TEXT DEFAULT '',
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS self_improvement_rules (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    business_id TEXT NOT NULL,
                    rule_text TEXT NOT NULL,
                    source TEXT DEFAULT 'auto',
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS security_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    chat_id TEXT DEFAULT '',
                    event_type TEXT NOT NULL,
                    detail TEXT DEFAULT '',
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS whitelist (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    phone TEXT UNIQUE NOT NULL,
                    label TEXT DEFAULT '',
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );
                """
            )

    def upsert_chat(self, chat_id: str, contact_name: str = "", phone: str = "", language: str | None = None) -> None:
        with self._connect() as conn:
            existing = conn.execute("SELECT chat_id, language FROM chats WHERE chat_id = ?", (chat_id,)).fetchone()
            if existing:
                conn.execute(
                    """
                    UPDATE chats
                    SET contact_name = COALESCE(NULLIF(?, ''), contact_name),
                        phone = COALESCE(NULLIF(?, ''), phone),
                        language = COALESCE(?, language),
                        last_message_at = CURRENT_TIMESTAMP
                    WHERE chat_id = ?
                    """,
                    (contact_name, phone, language, chat_id),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO chats (chat_id, contact_name, phone, language)
                    VALUES (?, ?, ?, ?)
                    """,
                    (chat_id, contact_name, phone, language or "en"),
                )

    def is_ai_enabled(self, chat_id: str) -> bool:
        with self._connect() as conn:
            row = conn.execute("SELECT ai_enabled FROM chats WHERE chat_id = ?", (chat_id,)).fetchone()
            return bool(row["ai_enabled"]) if row else True

    def set_ai_enabled(self, chat_id: str, enabled: bool) -> None:
        with self._connect() as conn:
            conn.execute("UPDATE chats SET ai_enabled = ? WHERE chat_id = ?", (1 if enabled else 0, chat_id))

    def add_message(
        self,
        chat_id: str,
        direction: str,
        msg_type: str,
        text_content: str,
        language: str = "en",
        audio_path: str = "",
        provider_info: str = "",
    ) -> int:
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO messages (chat_id, direction, msg_type, language, text_content, audio_path, provider_info)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (chat_id, direction, msg_type, language, text_content, audio_path, provider_info),
            )
            return int(cur.lastrowid or 0)

    def list_chats(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT c.*,
                       (SELECT text_content FROM messages m WHERE m.chat_id = c.chat_id ORDER BY m.id DESC LIMIT 1) AS last_message,
                       (SELECT msg_type FROM messages m WHERE m.chat_id = c.chat_id ORDER BY m.id DESC LIMIT 1) AS last_msg_type
                FROM chats c
                ORDER BY c.last_message_at DESC
                """
            ).fetchall()
            return [dict(r) for r in rows]

    def get_messages(self, chat_id: str, limit: int = 50) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?",
                (chat_id, limit),
            ).fetchall()
            return [dict(r) for r in reversed(rows)]

    def upsert_lead(self, chat_id: str, **fields: Any) -> None:
        allowed = {
            "name",
            "phone",
            "language",
            "property_type",
            "service_needed",
            "budget_range",
            "location",
            "site_visit_date",
            "status",
            "notes",
        }
        clean = {k: v for k, v in fields.items() if k in allowed and v is not None and v != ""}
        with self._connect() as conn:
            existing = conn.execute("SELECT id FROM leads WHERE chat_id = ?", (chat_id,)).fetchone()
            if not existing:
                conn.execute("INSERT INTO leads (chat_id) VALUES (?)", (chat_id,))
            if clean:
                sets = ", ".join(f"{k} = ?" for k in clean)
                vals = list(clean.values()) + [chat_id]
                conn.execute(
                    f"UPDATE leads SET {sets}, updated_at = CURRENT_TIMESTAMP WHERE chat_id = ?",
                    vals,
                )

    def list_leads(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM leads ORDER BY updated_at DESC").fetchall()
            return [dict(r) for r in rows]

    def get_kv(self, key: str, default: Any = None) -> Any:
        with self._connect() as conn:
            row = conn.execute("SELECT v FROM settings_kv WHERE k = ?", (key,)).fetchone()
            if not row:
                return default
            try:
                return json.loads(row["v"])
            except json.JSONDecodeError:
                return row["v"]

    def set_kv(self, key: str, value: Any) -> None:
        raw = json.dumps(value)
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO settings_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v",
                (key, raw),
            )

    def list_appointments(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM appointments ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'confirmed' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END, id DESC"
            ).fetchall()
            return [dict(r) for r in rows]

    @staticmethod
    def _normalize_appt_date(raw: str) -> str:
        from datetime import date, timedelta

        val = (raw or "").strip()
        low = val.lower()
        if not low or low == "today":
            return date.today().isoformat()
        if low == "tomorrow":
            return (date.today() + timedelta(days=1)).isoformat()
        return val

    def create_or_update_appointment_from_chat(self, chat_id: str, **fields: Any) -> int:
        allowed = {
            "customer_name", "phone", "business_id", "visit_type",
            "location", "service_needed", "scheduled_date", "scheduled_time", "status", "notes",
        }
        clean = {k: v for k, v in fields.items() if k in allowed and v is not None and v != ""}
        if "scheduled_date" in clean:
            clean["scheduled_date"] = self._normalize_appt_date(str(clean["scheduled_date"]))
        with self._connect() as conn:
            existing = None
            if chat_id:
                existing = conn.execute(
                    "SELECT id FROM appointments WHERE chat_id = ? AND status IN ('pending', 'confirmed') ORDER BY id DESC LIMIT 1",
                    (chat_id,),
                ).fetchone()
            if existing:
                if clean:
                    sets = ", ".join(f"{k} = ?" for k in clean)
                    vals = list(clean.values()) + [existing["id"]]
                    conn.execute(
                        f"UPDATE appointments SET {sets}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                        vals,
                    )
                appt_id = int(existing["id"])
            else:
                cols = ["chat_id"] + list(clean.keys())
                placeholders = ", ".join("?" for _ in cols)
                cur = conn.execute(
                    f"INSERT INTO appointments ({', '.join(cols)}) VALUES ({placeholders})",
                    [chat_id] + list(clean.values()),
                )
                appt_id = int(cur.lastrowid or 0)
            if chat_id and clean.get("scheduled_date"):
                conn.execute(
                    "UPDATE leads SET site_visit_date = ?, updated_at = CURRENT_TIMESTAMP WHERE chat_id = ?",
                    (clean["scheduled_date"], chat_id),
                )
            return appt_id

    def update_appointment(self, appt_id: int, **fields: Any) -> bool:
        allowed = {
            "customer_name", "phone", "visit_type", "location",
            "service_needed", "scheduled_date", "scheduled_time", "status", "notes",
        }
        clean = {k: v for k, v in fields.items() if k in allowed and v is not None}
        if not clean:
            return False
        sets = ", ".join(f"{k} = ?" for k in clean)
        vals = list(clean.values()) + [appt_id]
        with self._connect() as conn:
            cur = conn.execute(
                f"UPDATE appointments SET {sets}, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                vals,
            )
            return cur.rowcount > 0

    def delete_appointment(self, appt_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM appointments WHERE id = ?", (appt_id,))
            return cur.rowcount > 0

    STANDARD_SLOTS = ("10:00 AM", "12:00 PM", "02:30 PM", "04:30 PM", "06:00 PM")

    def get_available_slots(self, scheduled_date: str) -> dict[str, Any]:
        target = self._normalize_appt_date(scheduled_date or "Today")
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT scheduled_time FROM appointments WHERE LOWER(scheduled_date) = LOWER(?) AND status IN ('pending', 'confirmed')",
                (target,),
            ).fetchall()
        booked = {str(r["scheduled_time"]).strip().upper() for r in rows if r["scheduled_time"]}
        available = [s for s in self.STANDARD_SLOTS if s.upper() not in booked]
        return {
            "date": target,
            "available": available,
            "booked": sorted(booked),
        }

    def log_security_event(self, chat_id: str, event_type: str, detail: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO security_events (chat_id, event_type, detail) VALUES (?, ?, ?)",
                (chat_id, event_type, detail[:240]),
            )

    def list_security_events(self, limit: int = 30) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM security_events ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    # ---------------- Whitelist ----------------
    def is_whitelist_enabled(self) -> bool:
        return bool(self.get_kv("whitelist_enabled", True))

    def set_whitelist_enabled(self, enabled: bool) -> None:
        self.set_kv("whitelist_enabled", bool(enabled))

    def list_whitelist(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM whitelist ORDER BY id DESC").fetchall()
            return [dict(r) for r in rows]

    def add_whitelist_number(self, phone: str, label: str = "") -> dict[str, Any]:
        norm = normalize_phone(phone)
        if len(norm) < 7:
            raise ValueError("Phone number must contain at least 7 digits")
        clean_label = label.strip()[:80]
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO whitelist (phone, label)
                VALUES (?, ?)
                ON CONFLICT(phone) DO UPDATE SET label = COALESCE(NULLIF(excluded.label, ''), whitelist.label)
                """,
                (norm, clean_label),
            )
            row = conn.execute("SELECT * FROM whitelist WHERE phone = ?", (norm,)).fetchone()
            return dict(row)

    def remove_whitelist_number(self, entry_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM whitelist WHERE id = ?", (entry_id,))
            return cur.rowcount > 0

    def is_number_whitelisted(self, phone_or_chat_id: str) -> bool:
        if not self.is_whitelist_enabled():
            return True
        incoming = normalize_phone(phone_or_chat_id)
        if not incoming:
            return False
        with self._connect() as conn:
            rows = conn.execute("SELECT phone FROM whitelist").fetchall()
        for row in rows:
            w_phone = row["phone"]
            if incoming == w_phone:
                return True
            if (len(incoming) == 10 or len(w_phone) == 10) and len(incoming) >= 10 and len(w_phone) >= 10:
                if incoming[-10:] == w_phone[-10:]:
                    return True
        return False

    def clear_history(self) -> dict[str, int]:
        """Delete all conversation history, leads, appointments, cache, memories, and security events."""
        tables = (
            "messages",
            "chats",
            "leads",
            "appointments",
            "cag_cache",
            "mag_memories",
            "security_events",
            "self_improvement_rules",
        )
        counts: dict[str, int] = {}
        with self._connect() as conn:
            for table in tables:
                cur = conn.execute(f"DELETE FROM {table}")
                counts[table] = cur.rowcount
            conn.execute(
                "DELETE FROM sqlite_sequence WHERE name IN ({})".format(
                    ",".join("?" for _ in tables)
                ),
                tables,
            )
        return counts
