"""Async client for WAHA (devlikeapro/waha) WhatsApp HTTP API."""

from __future__ import annotations

import base64
from pathlib import Path
from typing import Any

import httpx


class WahaClient:
    def __init__(self, base_url: str, api_key: str, session: str = "default"):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.session = session

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["X-Api-Key"] = self.api_key
        return headers

    async def get_sessions(self) -> list[dict[str, Any]]:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(f"{self.base_url}/api/sessions?all=true", headers=self._headers())
            resp.raise_for_status()
            return resp.json()

    async def resolve_lid_to_phone(self, chat_id: str, session: str | None = None) -> str | None:
        """Resolve a WhatsApp @lid JID to a real @c.us phone JID via WAHA."""
        if not chat_id.endswith("@lid"):
            return chat_id
        sess = session or self.session
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    f"{self.base_url}/api/{sess}/lids/{chat_id}",
                    headers=self._headers(),
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, dict) and data.get("pn"):
                        return str(data["pn"])
                # Fallback: list all LIDs if single-lookup endpoint differs
                list_resp = await client.get(
                    f"{self.base_url}/api/{sess}/lids",
                    headers=self._headers(),
                )
                if list_resp.status_code == 200:
                    items = list_resp.json()
                    if isinstance(items, list):
                        for item in items:
                            if item.get("lid") == chat_id and item.get("pn"):
                                return str(item["pn"])
        except Exception:
            pass
        return None

    async def start_session(self, session: str | None = None) -> dict[str, Any]:
        sess = session or self.session
        noweb_cfg = {"noweb": {"store": {"enabled": True, "fullSync": True}}}
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{self.base_url}/api/sessions/{sess}/start",
                headers=self._headers(),
            )
            if resp.status_code == 404:
                resp = await client.post(
                    f"{self.base_url}/api/sessions",
                    headers=self._headers(),
                    json={"name": sess, "start": True, "config": noweb_cfg},
                )
            else:
                await client.put(
                    f"{self.base_url}/api/sessions/{sess}",
                    headers=self._headers(),
                    json={"config": noweb_cfg},
                )
            resp.raise_for_status()
            return resp.json()

    async def get_qr_base64(self, session: str | None = None) -> str | None:
        sess = session or self.session
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{self.base_url}/api/{sess}/auth/qr",
                headers={"X-Api-Key": self.api_key} if self.api_key else {},
            )
            if resp.status_code != 200:
                return None
            ct = resp.headers.get("content-type", "")
            if "application/json" in ct:
                data = resp.json()
                return data.get("data") or data.get("qr")
            b64 = base64.b64encode(resp.content).decode("ascii")
            return f"data:image/png;base64,{b64}"

    async def send_text(self, chat_id: str, text: str, session: str | None = None) -> dict[str, Any]:
        sess = session or self.session
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{self.base_url}/api/sendText",
                headers=self._headers(),
                json={"session": sess, "chatId": chat_id, "text": text},
            )
            resp.raise_for_status()
            return resp.json()

    async def send_voice(self, chat_id: str, audio_bytes: bytes, mimetype: str = "audio/ogg; codecs=opus", session: str | None = None) -> dict[str, Any]:
        sess = session or self.session
        b64 = base64.b64encode(audio_bytes).decode("ascii")
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/api/sendVoice",
                headers=self._headers(),
                json={
                    "session": sess,
                    "chatId": chat_id,
                    "file": {
                        "mimetype": mimetype,
                        "data": b64,
                        "filename": "reply.ogg",
                    },
                },
            )
            resp.raise_for_status()
            return resp.json()

    async def send_image(
        self,
        chat_id: str,
        image_bytes: bytes,
        caption: str = "",
        mimetype: str = "image/png",
        filename: str = "design.png",
        session: str | None = None,
    ) -> dict[str, Any]:
        sess = session or self.session
        b64 = base64.b64encode(image_bytes).decode("ascii")
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/api/sendImage",
                headers=self._headers(),
                json={
                    "session": sess,
                    "chatId": chat_id,
                    "caption": caption,
                    "file": {
                        "mimetype": mimetype,
                        "data": b64,
                        "filename": filename,
                    },
                },
            )
            resp.raise_for_status()
            return resp.json()

    async def send_file(
        self,
        chat_id: str,
        file_bytes: bytes,
        caption: str = "",
        mimetype: str = "application/pdf",
        filename: str = "estimate.pdf",
        session: str | None = None,
    ) -> dict[str, Any]:
        sess = session or self.session
        b64 = base64.b64encode(file_bytes).decode("ascii")
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{self.base_url}/api/sendFile",
                headers=self._headers(),
                json={
                    "session": sess,
                    "chatId": chat_id,
                    "caption": caption,
                    "file": {
                        "mimetype": mimetype,
                        "data": b64,
                        "filename": filename,
                    },
                },
            )
            resp.raise_for_status()
            return resp.json()

    async def download_media(self, media_url: str, max_bytes: int = 8 * 1024 * 1024) -> bytes:
        # Rewrite WAHA internal container hostnames (e.g. http://waha:3000/...) to configured base_url
        from urllib.parse import urlparse

        parsed = urlparse(media_url)
        if media_url.startswith("/"):
            url = f"{self.base_url}{media_url}"
        elif parsed.scheme in ("http", "https") and parsed.hostname not in ("localhost", "127.0.0.1"):
            base_parsed = urlparse(self.base_url)
            if parsed.hostname and "." not in parsed.hostname:
                url = f"{base_parsed.scheme}://{base_parsed.netloc}{parsed.path}"
                if parsed.query:
                    url = f"{url}?{parsed.query}"
            else:
                url = media_url
        else:
            url = media_url

        headers = {"X-Api-Key": self.api_key} if (self.api_key and url.startswith(self.base_url)) else {}
        async with httpx.AsyncClient(timeout=30.0) as client:
            async with client.stream("GET", url, headers=headers) as resp:
                resp.raise_for_status()
                cl = resp.headers.get("content-length")
                if cl and cl.isdigit() and int(cl) > max_bytes:
                    raise ValueError(f"Media exceeds size cap ({cl} > {max_bytes} bytes)")
                buf = bytearray()
                async for chunk in resp.aiter_bytes():
                    buf.extend(chunk)
                    if len(buf) > max_bytes:
                        raise ValueError(f"Media stream exceeded size cap ({max_bytes} bytes)")
                return bytes(buf)
