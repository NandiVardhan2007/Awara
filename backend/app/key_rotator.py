"""Round-robin + cooldown API key rotator with live usage & remaining-quota tracking."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from typing import Any, Mapping

PROVIDER_FREE_LIMITS: dict[str, dict[str, Any]] = {
    "gemini": {"unit_label": "tokens/day", "limit_per_key": 1_000_000},
    "groq": {"unit_label": "tokens/day", "limit_per_key": 500_000},
    "nvidia": {"unit_label": "requests/mo", "limit_per_key": 1_000},
    "sarvam": {"unit_label": "chars", "limit_per_key": 50_000},
    "cartesia": {"unit_label": "credits/mo", "limit_per_key": 20_000},
}


@dataclass
class KeySlot:
    key: str
    masked: str
    requests: int = 0
    errors: int = 0
    units_used: int = 0
    cooldown_until: float = 0.0
    last_error: str = ""
    rate_remaining_reqs: str = ""
    rate_remaining_tokens: str = ""


class KeyPool:
    """Thread-safe round-robin key pool with automatic rate-limit cooldown and quota tracking."""

    def __init__(self, provider: str, keys: list[str], default_cooldown_sec: int = 60):
        self.provider = provider
        self.default_cooldown_sec = default_cooldown_sec
        self._lock = threading.Lock()
        self._index = 0
        self.slots: list[KeySlot] = [
            KeySlot(key=k, masked=self._mask(k)) for k in keys if k
        ]

    @staticmethod
    def _mask(key: str) -> str:
        if len(key) <= 10:
            return "***"
        return f"{key[:5]}...{key[-4:]}"

    def add_key(self, key: str) -> None:
        key = key.strip()
        if not key:
            return
        with self._lock:
            if any(s.key == key for s in self.slots):
                return
            self.slots.append(KeySlot(key=key, masked=self._mask(key)))

    def remove_key(self, masked_or_full: str) -> bool:
        with self._lock:
            before = len(self.slots)
            self.slots = [
                s for s in self.slots if s.key != masked_or_full and s.masked != masked_or_full
            ]
            if self._index >= len(self.slots):
                self._index = 0
            return len(self.slots) < before

    def next_key(self) -> KeySlot | None:
        now = time.time()
        with self._lock:
            if not self.slots:
                return None
            n = len(self.slots)
            for offset in range(n):
                idx = (self._index + offset) % n
                slot = self.slots[idx]
                if slot.cooldown_until <= now:
                    self._index = (idx + 1) % n
                    slot.requests += 1
                    return slot
            return None

    def record_usage(self, key: str, units: int = 0, headers: Mapping[str, str] | None = None) -> None:
        with self._lock:
            for slot in self.slots:
                if slot.key == key:
                    slot.units_used += max(0, int(units))
                    if headers:
                        rem_req = headers.get("x-ratelimit-remaining-requests")
                        rem_tok = headers.get("x-ratelimit-remaining-tokens")
                        if rem_req is not None:
                            slot.rate_remaining_reqs = str(rem_req)
                        if rem_tok is not None:
                            slot.rate_remaining_tokens = str(rem_tok)
                    break

    def mark_error(self, key: str, reason: str, cooldown_sec: int | None = None) -> None:
        cd = cooldown_sec if cooldown_sec is not None else self.default_cooldown_sec
        with self._lock:
            for slot in self.slots:
                if slot.key == key:
                    slot.errors += 1
                    slot.last_error = reason[:200]
                    slot.cooldown_until = time.time() + cd
                    break

    def load_saved_stats(self, saved: dict[str, dict[str, Any]]) -> None:
        with self._lock:
            for slot in self.slots:
                st = saved.get(slot.masked)
                if st:
                    slot.requests = int(st.get("requests", 0))
                    slot.errors = int(st.get("errors", 0))
                    slot.units_used = int(st.get("units_used", 0))

    def export_stats(self) -> dict[str, dict[str, Any]]:
        with self._lock:
            return {
                s.masked: {
                    "requests": s.requests,
                    "errors": s.errors,
                    "units_used": s.units_used,
                }
                for s in self.slots
            }

    def status(self) -> dict[str, Any]:
        now = time.time()
        meta = PROVIDER_FREE_LIMITS.get(self.provider, {"unit_label": "units", "limit_per_key": 100_000})
        limit_per_key = meta["limit_per_key"]
        with self._lock:
            total_keys = len(self.slots)
            total_limit = total_keys * limit_per_key
            total_used = sum(s.units_used for s in self.slots)
            total_remaining = max(0, total_limit - total_used)
            remaining_pct = round((total_remaining / total_limit) * 100, 1) if total_limit > 0 else 0.0
            return {
                "provider": self.provider,
                "total_keys": total_keys,
                "available_keys": sum(1 for s in self.slots if s.cooldown_until <= now),
                "unit_label": meta["unit_label"],
                "limit_per_key": limit_per_key,
                "total_limit": total_limit,
                "total_used": total_used,
                "total_remaining": total_remaining,
                "remaining_pct": remaining_pct,
                "slots": [
                    {
                        "masked": s.masked,
                        "requests": s.requests,
                        "errors": s.errors,
                        "units_used": s.units_used,
                        "remaining_units": max(0, limit_per_key - s.units_used),
                        "remaining_pct": round(max(0, limit_per_key - s.units_used) / limit_per_key * 100, 1)
                        if limit_per_key > 0
                        else 0.0,
                        "rate_remaining_reqs": s.rate_remaining_reqs,
                        "rate_remaining_tokens": s.rate_remaining_tokens,
                        "in_cooldown": s.cooldown_until > now,
                        "cooldown_remaining_sec": max(0, int(s.cooldown_until - now)),
                        "last_error": s.last_error,
                    }
                    for s in self.slots
                ],
            }


class KeyRotatorRegistry:
    """Holds KeyPool instances for all AI & Voice providers."""

    PROVIDERS = ("gemini", "groq", "nvidia", "sarvam", "cartesia")

    def __init__(self, initial_keys: dict[str, list[str]] | None = None):
        initial_keys = initial_keys or {}
        self.pools: dict[str, KeyPool] = {
            p: KeyPool(p, initial_keys.get(p, [])) for p in self.PROVIDERS
        }

    def get_pool(self, provider: str) -> KeyPool:
        if provider not in self.pools:
            self.pools[provider] = KeyPool(provider, [])
        return self.pools[provider]

    def all_status(self) -> list[dict[str, Any]]:
        return [self.pools[p].status() for p in self.PROVIDERS]

    def load_saved_stats(self, saved: dict[str, dict[str, dict[str, Any]]]) -> None:
        if not isinstance(saved, dict):
            return
        for prov, stats in saved.items():
            if prov in self.pools and isinstance(stats, dict):
                self.pools[prov].load_saved_stats(stats)

    def export_stats(self) -> dict[str, dict[str, dict[str, Any]]]:
        return {p: self.pools[p].export_stats() for p in self.PROVIDERS}
