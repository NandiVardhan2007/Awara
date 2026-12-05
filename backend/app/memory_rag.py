"""RAG (Retrieval-Augmented Generation), CAG (Cache-Augmented Generation), and MAG (Memory-Augmented Generation)."""

from __future__ import annotations

import math
import re
from collections import Counter
from typing import Any

from .db import Database

STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "for", "to", "of", "and", "or",
    "i", "we", "you", "my", "our", "me", "do", "does", "can", "please", "hi", "hello", "want", "need",
}

DEFAULT_RAG_SEED: list[dict[str, str]] = [
    {
        "business_id": "demo_studio",
        "title": "Window Blinds & Curtains Catalog",
        "category": "catalog",
        "content": (
            "Demo Design Studio stocks Roller Blinds (blackout & translucent, Rs 85-180/sq.ft), "
            "Zebra / Day-Night Blinds (Rs 140-220/sq.ft), Wooden & PVC Venetian Blinds, Roman Blinds, "
            "and custom designer curtains with motorized or manual tracks. "
            "Free doorstep measurement within 24 hours."
        ),
    },
    {
        "business_id": "demo_studio",
        "title": "Wallpapers, Flooring & Balcony Safety",
        "category": "materials",
        "content": (
            "3D customized wallpapers and non-woven wallpapers start from Rs 65/sq.ft installed. "
            "Flooring includes SPC wooden flooring, vinyl planks, gym rubber mats, and artificial grass. "
            "Invisible balcony safety grills and pleated mosquito door nets are custom-fitted on site."
        ),
    },
    {
        "business_id": "demo_studio",
        "title": "Modular Kitchens & Plywood Grades",
        "category": "materials",
        "content": (
            "Modular kitchens use BWP (Boiling Water Proof, IS:710 marine grade) plywood for wet zones "
            "and BWR/HDHMR for wardrobes and dry cabinets. Finishes include Matte/Gloss Laminates, Acrylic, "
            "Membrane, and PU Duco paint with soft-close hardware. "
            "Standard 2BHK/3BHK kitchen execution timeline is 25-35 days after 3D design sign-off."
        ),
    },
    {
        "business_id": "demo_studio",
        "title": "False Ceiling Options & Pricing",
        "category": "catalog",
        "content": (
            "False ceiling options include Gypsum board ceilings (Rs 85-120/sq.ft), "
            "POP designer coves, PVC moisture-proof ceilings for bathrooms/balconies (Rs 95-140/sq.ft), and "
            "wooden/WPC louver ceiling accents (Rs 160+/sq.ft) with warm LED cove lighting."
        ),
    },
]


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[\w\u0C00-\u0C7F\u0900-\u097F]+", text.lower())
    return [t for t in tokens if t not in STOPWORDS and len(t) > 1]


def _cosine_sim(a: Counter[str], b: Counter[str]) -> float:
    if not a or not b:
        return 0.0
    common = set(a.keys()) & set(b.keys())
    dot = sum(a[k] * b[k] for k in common)
    mag_a = math.sqrt(sum(v * v for v in a.values()))
    mag_b = math.sqrt(sum(v * v for v in b.values()))
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (mag_a * mag_b)


class RAGCAGMAG:
    """Unified Retrieval (RAG), Semantic Cache (CAG), and Long-Term Customer Memory (MAG)."""

    def __init__(self, db: Database):
        self.db = db
        self._seed_rag_if_empty()

    def _seed_rag_if_empty(self) -> None:
        with self.db._connect() as conn:
            count = conn.execute("SELECT COUNT(*) FROM rag_documents").fetchone()[0]
            if count == 0:
                for doc in DEFAULT_RAG_SEED:
                    conn.execute(
                        "INSERT INTO rag_documents (business_id, title, category, content) VALUES (?, ?, ?, ?)",
                        (doc["business_id"], doc["title"], doc["category"], doc["content"]),
                    )

    # ---------------- RAG ----------------
    def list_documents(self, business_id: str | None = None) -> list[dict[str, Any]]:
        with self.db._connect() as conn:
            if business_id:
                rows = conn.execute(
                    "SELECT * FROM rag_documents WHERE business_id = ? ORDER BY id DESC", (business_id,)
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM rag_documents ORDER BY id DESC").fetchall()
            return [dict(r) for r in rows]

    def add_document(self, business_id: str, title: str, category: str, content: str) -> dict[str, Any]:
        with self.db._connect() as conn:
            cur = conn.execute(
                "INSERT INTO rag_documents (business_id, title, category, content) VALUES (?, ?, ?, ?)",
                (business_id, title.strip(), category.strip() or "catalog", content.strip()),
            )
            row = conn.execute("SELECT * FROM rag_documents WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    def delete_document(self, doc_id: int) -> bool:
        with self.db._connect() as conn:
            cur = conn.execute("DELETE FROM rag_documents WHERE id = ?", (doc_id,))
            return cur.rowcount > 0

    def retrieve_rag(self, business_id: str, query: str, top_k: int = 2) -> list[dict[str, Any]]:
        docs = self.list_documents(business_id)
        if not docs:
            return []
        q_vec = Counter(_tokenize(query))
        scored: list[tuple[float, dict[str, Any]]] = []
        for doc in docs:
            d_vec = Counter(_tokenize(f"{doc['title']} {doc['category']} {doc['content']}"))
            sim = _cosine_sim(q_vec, d_vec)
            if sim > 0.05:
                scored.append((sim, doc))
        scored.sort(key=lambda x: x[0], reverse=True)
        return [
            {"id": d["id"], "title": d["title"], "category": d["category"], "content": d["content"], "score": round(s, 3)}
            for s, d in scored[:top_k]
        ]

    # ---------------- CAG ----------------
    @staticmethod
    def _trigram_vec(text: str) -> Counter[str]:
        s = f" {text.lower().strip()} "
        return Counter(s[i : i + 3] for i in range(max(0, len(s) - 2)))

    def lookup_cag(self, business_id: str, language: str, query: str, threshold: float = 0.82) -> dict[str, Any] | None:
        norm = " ".join(_tokenize(query))
        if len(norm) < 6:
            return None
        q_vec = Counter(norm.split())
        q_tri = self._trigram_vec(norm)
        with self.db._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM cag_cache WHERE business_id = ? AND language = ?",
                (business_id, language),
            ).fetchall()
            best_row = None
            best_score = 0.0
            for r in rows:
                c_norm = r["normalized_query"]
                if c_norm == norm:
                    score = 1.0
                else:
                    tok_sim = _cosine_sim(q_vec, Counter(c_norm.split()))
                    tri_sim = _cosine_sim(q_tri, self._trigram_vec(c_norm))
                    score = 0.65 * tok_sim + 0.35 * tri_sim
                if score > best_score:
                    best_score = score
                    best_row = r
            if best_row and best_score >= threshold:
                conn.execute(
                    "UPDATE cag_cache SET hits = hits + 1, tokens_saved = tokens_saved + 650, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    (best_row["id"],),
                )
                return {
                    "id": best_row["id"],
                    "reply_text": best_row["reply_text"],
                    "similarity": round(best_score, 3),
                    "hits": best_row["hits"] + 1,
                }
        return None

    def store_cag(self, business_id: str, language: str, query: str, reply_text: str) -> None:
        norm = " ".join(_tokenize(query))
        if len(norm) < 6 or not reply_text.strip():
            return
        with self.db._connect() as conn:
            existing = conn.execute(
                "SELECT id FROM cag_cache WHERE business_id = ? AND language = ? AND normalized_query = ?",
                (business_id, language, norm),
            ).fetchone()
            if existing:
                conn.execute(
                    "UPDATE cag_cache SET reply_text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                    (reply_text.strip(), existing["id"]),
                )
            else:
                conn.execute(
                    "INSERT INTO cag_cache (business_id, language, query_text, normalized_query, reply_text) VALUES (?, ?, ?, ?, ?)",
                    (business_id, language, query.strip(), norm, reply_text.strip()),
                )

    def list_cag(self) -> list[dict[str, Any]]:
        with self.db._connect() as conn:
            rows = conn.execute("SELECT * FROM cag_cache ORDER BY hits DESC, updated_at DESC LIMIT 50").fetchall()
            return [dict(r) for r in rows]

    def delete_cag(self, cache_id: int) -> bool:
        with self.db._connect() as conn:
            cur = conn.execute("DELETE FROM cag_cache WHERE id = ?", (cache_id,))
            return cur.rowcount > 0

    def clear_cag(self, business_id: str | None = None) -> None:
        with self.db._connect() as conn:
            if business_id:
                conn.execute("DELETE FROM cag_cache WHERE business_id = ?", (business_id,))
            else:
                conn.execute("DELETE FROM cag_cache")

    # ---------------- MAG ----------------
    def get_mag_memories(self, chat_id: str) -> list[dict[str, Any]]:
        with self.db._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM mag_memories WHERE chat_id = ? ORDER BY updated_at DESC", (chat_id,)
            ).fetchall()
            return [dict(r) for r in rows]

    def list_all_mag(self) -> list[dict[str, Any]]:
        with self.db._connect() as conn:
            rows = conn.execute("SELECT * FROM mag_memories ORDER BY updated_at DESC LIMIT 100").fetchall()
            return [dict(r) for r in rows]

    def upsert_mag_fact(self, chat_id: str, fact_key: str, fact_value: str, source: str = "auto") -> None:
        if not chat_id or not fact_key or not fact_value:
            return
        with self.db._connect() as conn:
            conn.execute(
                """
                INSERT INTO mag_memories (chat_id, fact_key, fact_value, source)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(chat_id, fact_key) DO UPDATE SET
                    fact_value = excluded.fact_value,
                    source = excluded.source,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (chat_id, fact_key.strip(), str(fact_value).strip(), source),
            )

    def delete_mag_fact(self, mem_id: int) -> bool:
        with self.db._connect() as conn:
            cur = conn.execute("DELETE FROM mag_memories WHERE id = ?", (mem_id,))
            return cur.rowcount > 0

    def record_mag_from_signals(self, chat_id: str, language: str, signals: dict[str, str]) -> None:
        for key in ("property_type", "service_needed", "location", "budget_range"):
            if signals.get(key):
                self.upsert_mag_fact(chat_id, key, signals[key], "auto")

    def reflect_and_learn(self, chat_id: str, business_id: str, user_text: str) -> None:
        """Self-improving memory: extract style/material preferences into MAG and reusable rules into lessons."""
        lower = user_text.lower()
        for style in ("modern", "minimalist", "luxury", "traditional", "wooden", "acrylic", "matte", "glossy"):
            if style in lower:
                self.upsert_mag_fact(chat_id, "style_preference", style.title(), "self-improve")
                break
        for color in ("beige", "white", "walnut", "sage", "green", "blue", "grey", "gray", "gold", "brass", "cream"):
            if color in lower:
                self.upsert_mag_fact(chat_id, "color_palette", color.title(), "self-improve")
                break
        if any(w in lower for w in ("waterproof", "termite", "bwp", "marine")):
            self.upsert_mag_fact(chat_id, "material_priority", "Waterproof / Termite-proof BWP", "self-improve")

        # Store customer-specific preferences/instructions in per-chat MAG memory
        # (global self_improvement_rules are reserved for admin-curated lessons)
        if any(p in lower for p in ("remember that", "always ", "don't ", "never ", "prefer ")):
            self.upsert_mag_fact(chat_id, "customer_preference", user_text.strip()[:140], "self-improve")

    def list_lessons(self, business_id: str | None = None) -> list[dict[str, Any]]:
        with self.db._connect() as conn:
            if business_id:
                rows = conn.execute(
                    "SELECT * FROM self_improvement_rules WHERE business_id = ? ORDER BY id DESC LIMIT 30",
                    (business_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM self_improvement_rules ORDER BY id DESC LIMIT 50").fetchall()
            return [dict(r) for r in rows]

    def add_lesson(self, business_id: str, rule_text: str, source: str = "manual") -> dict[str, Any]:
        with self.db._connect() as conn:
            cur = conn.execute(
                "INSERT INTO self_improvement_rules (business_id, rule_text, source) VALUES (?, ?, ?)",
                (business_id, rule_text.strip(), source),
            )
            row = conn.execute("SELECT * FROM self_improvement_rules WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    def delete_lesson(self, rule_id: int) -> bool:
        with self.db._connect() as conn:
            cur = conn.execute("DELETE FROM self_improvement_rules WHERE id = ?", (rule_id,))
            return cur.rowcount > 0

    def stats(self) -> dict[str, Any]:
        with self.db._connect() as conn:
            rag_count = conn.execute("SELECT COUNT(*) FROM rag_documents").fetchone()[0]
            cag_row = conn.execute("SELECT COUNT(*) AS cnt, COALESCE(SUM(hits),0) AS hits, COALESCE(SUM(tokens_saved),0) AS saved FROM cag_cache").fetchone()
            mag_count = conn.execute("SELECT COUNT(*) FROM mag_memories").fetchone()[0]
            lessons_count = conn.execute("SELECT COUNT(*) FROM self_improvement_rules").fetchone()[0]
            return {
                "rag_documents": rag_count,
                "cag_entries": cag_row["cnt"],
                "cag_hits": cag_row["hits"],
                "cag_tokens_saved": cag_row["saved"],
                "mag_memories": mag_count,
                "self_improvement_rules": lessons_count,
            }
