"""Voice pipeline: Groq Whisper STT + language detection, Sarvam AI (te/hi) & Cartesia (en) TTS, ffmpeg OGG Opus conversion."""

from __future__ import annotations

import asyncio
import base64
import subprocess
import tempfile
from pathlib import Path
from typing import Tuple

import httpx

from .key_rotator import KeyRotatorRegistry

LANG_ALIASES = {
    "telugu": "te",
    "te": "te",
    "te-in": "te",
    "hindi": "hi",
    "hi": "hi",
    "hi-in": "hi",
    "english": "en",
    "en": "en",
    "en-in": "en",
    "en-us": "en",
}


def normalize_lang(raw: str | None) -> str:
    if not raw:
        return "en"
    return LANG_ALIASES.get(raw.strip().lower(), "en")


def _language_from_transcript(text: str) -> str | None:
    """Return a language when the transcript contains a clear Indic script."""
    if any("\u0C00" <= ch <= "\u0C7F" for ch in text):
        return "te"
    if any("\u0900" <= ch <= "\u097F" for ch in text):
        return "hi"
    return None


def convert_to_ogg_opus(audio_bytes: bytes, input_suffix: str = ".wav") -> bytes:
    """Convert WAV/MP3 bytes to WhatsApp-compatible OGG (libopus) using ffmpeg."""
    with tempfile.TemporaryDirectory() as tmp:
        in_path = Path(tmp) / f"input{input_suffix}"
        out_path = Path(tmp) / "output.ogg"
        in_path.write_bytes(audio_bytes)
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(in_path),
            "-c:a",
            "libopus",
            "-application",
            "voip",
            "-b:a",
            "32k",
            "-ar",
            "24000",
            "-ac",
            "1",
            str(out_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, check=False)
        if proc.returncode != 0 or not out_path.exists():
            raise RuntimeError(f"ffmpeg conversion failed: {proc.stderr.decode(errors='ignore')[:300]}")
        return out_path.read_bytes()


class VoicePipeline:
    def __init__(self, registry: KeyRotatorRegistry):
        self.registry = registry

    async def transcribe_and_detect(self, audio_bytes: bytes, filename: str = "voice.ogg") -> Tuple[str, str, str]:
        """Returns (transcript_text, normalized_lang, provider_used). Prioritizes Sarvam saaras:v3 for Indic languages."""
        # 1. Try Sarvam AI STT (saaras:v3 - accurate for Telugu, Hindi, and Indian English)
        sarvam_pool = self.registry.get_pool("sarvam")
        for _ in range(max(1, len(sarvam_pool.slots))):
            slot = sarvam_pool.next_key()
            if not slot:
                break
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        "https://api.sarvam.ai/speech-to-text",
                        headers={"api-subscription-key": slot.key},
                        files={"file": (filename, audio_bytes, "audio/ogg")},
                        data={"model": "saaras:v3", "language_code": "unknown"},
                    )
                if resp.status_code in (401, 402, 429):
                    sarvam_pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                    continue
                resp.raise_for_status()
                data = resp.json()
                text = (data.get("transcript") or "").strip()
                sarvam_pool.record_usage(slot.key, units=max(1, len(text)), headers=resp.headers)
                lang = _language_from_transcript(text) or normalize_lang(data.get("language_code"))
                return text, lang, f"sarvam:saaras-v3 ({slot.masked})"
            except Exception as exc:
                sarvam_pool.mark_error(slot.key, str(exc), cooldown_sec=30)

        # 2. Fallback: Groq Whisper
        groq_pool = self.registry.get_pool("groq")
        for _ in range(max(1, len(groq_pool.slots))):
            slot = groq_pool.next_key()
            if not slot:
                break
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        "https://api.groq.com/openai/v1/audio/transcriptions",
                        headers={"Authorization": f"Bearer {slot.key}"},
                        files={"file": (filename, audio_bytes, "audio/ogg")},
                        data={
                            "model": "whisper-large-v3-turbo",
                            "response_format": "verbose_json",
                        },
                    )
                if resp.status_code in (401, 402, 429):
                    groq_pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                    continue
                resp.raise_for_status()
                data = resp.json()
                text = (data.get("text") or "").strip()
                groq_pool.record_usage(slot.key, units=max(1, len(text)), headers=resp.headers)
                lang = _language_from_transcript(text) or normalize_lang(data.get("language"))
                return text, lang, f"groq:whisper ({slot.masked})"
            except Exception as exc:
                groq_pool.mark_error(slot.key, str(exc), cooldown_sec=30)

        raise RuntimeError("No STT API keys available or all providers failed.")

    async def synthesize_voice(self, text: str, language: str) -> Tuple[bytes, str]:
        """Returns (ogg_opus_bytes, provider_used). Uses Cartesia sonic-3 for te/hi/en with Sarvam fallback."""
        lang = normalize_lang(language)
        try:
            return await self._tts_cartesia(text, lang)
        except Exception:
            return await self._tts_sarvam(text, lang)

    async def _tts_sarvam(self, text: str, lang: str) -> Tuple[bytes, str]:
        sarvam_pool = self.registry.get_pool("sarvam")
        target_code = {"te": "te-IN", "hi": "hi-IN", "en": "en-IN"}.get(lang, "en-IN")
        cleaned = text.replace("*", "").replace("#", "").replace("≈", "").replace("₹", "రూపాయలు ").strip()
        # Sarvam TTS accepts up to 500 chars per input cleanly
        chunks = [cleaned[i : i + 480] for i in range(0, len(cleaned), 480)] or [cleaned]

        for _ in range(max(1, len(sarvam_pool.slots))):
            slot = sarvam_pool.next_key()
            if not slot:
                break
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        "https://api.sarvam.ai/text-to-speech",
                        headers={
                            "api-subscription-key": slot.key,
                            "Content-Type": "application/json",
                        },
                        json={
                            "inputs": chunks[:3],
                            "target_language_code": target_code,
                            "speaker": "kavya",
                            "model": "bulbul:v3",
                            "pace": 1.06,
                            "temperature": 0.75,
                            "speech_sample_rate": 24000,
                            "enable_preprocessing": True,
                        },
                    )
                if resp.status_code in (401, 402, 429):
                    sarvam_pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                    continue
                resp.raise_for_status()
                sarvam_pool.record_usage(slot.key, units=len(cleaned), headers=resp.headers)
                audios = resp.json().get("audios") or []
                if not audios:
                    raise RuntimeError("Sarvam returned empty audio list")
                wav_chunks = [base64.b64decode(a) for a in audios if a]
                if len(wav_chunks) == 1:
                    wav_bytes = wav_chunks[0]
                else:
                    import io
                    import wave

                    out_buf = io.BytesIO()
                    with wave.open(io.BytesIO(wav_chunks[0]), "rb") as first_w:
                        params = first_w.getparams()
                        frames = [first_w.readframes(first_w.getnframes())]
                    for chunk in wav_chunks[1:]:
                        with wave.open(io.BytesIO(chunk), "rb") as w:
                            frames.append(w.readframes(w.getnframes()))
                    with wave.open(out_buf, "wb") as out_w:
                        out_w.setparams(params)
                        for f in frames:
                            out_w.writeframes(f)
                    wav_bytes = out_buf.getvalue()
                ogg_bytes = await asyncio.to_thread(convert_to_ogg_opus, wav_bytes, ".wav")
                return ogg_bytes, f"sarvam:bulbul ({slot.masked})"
            except Exception as exc:
                sarvam_pool.mark_error(slot.key, str(exc), cooldown_sec=30)

        raise RuntimeError("Sarvam TTS unavailable")

    async def _tts_cartesia(self, text: str, lang: str) -> Tuple[bytes, str]:
        cartesia_pool = self.registry.get_pool("cartesia")
        cartesia_lang = lang if lang in ("en", "hi", "te") else "en"
        cleaned = text.replace("*", "").replace("#", "").replace("≈", "").replace("₹", "rupees ").strip()
        # Use dedicated Telugu voice when speaking Telugu, otherwise Skylar (en/hi)
        voice_id = (
            "a5136bf9-224c-4d76-b823-52bd5efcffcc"
            if cartesia_lang == "te"
            else "db6b0ed5-d5d3-463d-ae85-518a07d3c2b4"
        )

        for _ in range(max(1, len(cartesia_pool.slots))):
            slot = cartesia_pool.next_key()
            if not slot:
                break
            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    resp = await client.post(
                        "https://api.cartesia.ai/tts/bytes",
                        headers={
                            "X-API-Key": slot.key,
                            "Cartesia-Version": "2024-11-13",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model_id": "sonic-3",
                            "transcript": cleaned,
                            "voice": {"mode": "id", "id": voice_id},
                            "language": cartesia_lang,
                            "generation_config": {
                                "speed": 1.04,
                                "emotion": "content",
                            },
                            "output_format": {
                                "container": "wav",
                                "encoding": "pcm_s16le",
                                "sample_rate": 24000,
                            },
                        },
                    )
                if resp.status_code in (401, 402, 429):
                    cartesia_pool.mark_error(slot.key, f"HTTP {resp.status_code}", cooldown_sec=90)
                    continue
                resp.raise_for_status()
                cartesia_pool.record_usage(slot.key, units=len(cleaned), headers=resp.headers)
                ogg_bytes = await asyncio.to_thread(convert_to_ogg_opus, resp.content, ".wav")
                return ogg_bytes, f"cartesia:sonic-3 ({slot.masked})"
            except Exception as exc:
                cartesia_pool.mark_error(slot.key, str(exc), cooldown_sec=30)

        raise RuntimeError("Cartesia TTS unavailable")
