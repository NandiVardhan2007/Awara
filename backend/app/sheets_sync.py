"""Google Sheets webhook sync & CSV export helpers for Leads and Appointments."""

from __future__ import annotations

import csv
import io
from typing import Any

import httpx


def rows_to_csv(rows: list[dict[str, Any]], columns: list[str]) -> str:
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=columns, extrasaction="ignore")
    writer.writeheader()
    for r in rows:
        writer.writerow({c: r.get(c, "") for c in columns})
    return buf.getvalue()


async def push_to_google_sheets(
    webhook_url: str,
    leads: list[dict[str, Any]],
    appointments: list[dict[str, Any]],
) -> dict[str, Any]:
    """Push Leads and Appointments to a Google Apps Script Web App URL."""
    url = (webhook_url or "").strip()
    if not url:
        raise RuntimeError("Google Sheets Webhook URL is not configured.")
    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
        resp = await client.post(
            url,
            json={
                "leads": leads,
                "appointments": appointments,
            },
        )
        resp.raise_for_status()
        return {"status": "synced", "leads_count": len(leads), "appointments_count": len(appointments)}
