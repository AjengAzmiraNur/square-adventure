"""Endpoint chatbot KUBI (AI tutor, Groq). Riwayat percakapan dikirim oleh aplikasi (disimpan di
perangkat siswa), jadi tidak ada perubahan skema database."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from ..deps import current_user, get_auth, get_repo
from ..services.kubi import FEW_SHOT, OFF_TOPIC_REPLY, KubiError, build_system_prompt, is_math_related
from .auth import _RateLimiter

router = APIRouter(prefix="/api/kubi", tags=["kubi"])

MAX_HISTORY = 12          # pesan terakhir yang diteruskan ke model
MAX_CHARS = 1200          # panjang maksimum satu pesan siswa
MAX_ASSISTANT_CHARS = 4000

kubi_limiter = _RateLimiter()


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str

    @field_validator("content")
    @classmethod
    def _clean(cls, v: str) -> str:
        return (v or "").replace("\x00", "").strip()


class ChatBody(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=60)
    page: str | None = Field(default=None, max_length=80)
    name: str | None = Field(default=None, max_length=60)


def _identify(request: Request) -> dict | None:
    """Profil siswa login (token Supabase) atau None untuk Mode Tamu."""
    header = request.headers.get("Authorization", "")
    if header.lower().startswith("bearer "):
        return current_user(request, get_repo(request), get_auth(request))
    if not request.app.state.settings.kubi_allow_guest:
        raise HTTPException(401, "Silakan masuk terlebih dahulu untuk mengobrol dengan KUBI.")
    return None


def client_ip(request: Request) -> str:
    """IP asli siswa. Di hosting dengan proxy (Vercel) IP ada di header yang diisi proxy itu sendiri;
    di laptop header tersebut diabaikan agar tidak bisa dipalsukan."""
    if request.app.state.settings.behind_proxy:
        real = request.headers.get("x-real-ip") or request.headers.get("x-forwarded-for", "").split(",")[0]
        if real.strip():
            return real.strip()
    return request.client.host if request.client else "unknown"


@router.post("/chat")
def chat(body: ChatBody, request: Request):
    settings = request.app.state.settings
    client = request.app.state.kubi
    if client is None:
        raise HTTPException(503, "KUBI belum aktif di server. Guru perlu mengisi GROQ_API_KEY (backend/.env atau Environment Variables di Vercel).")

    profile = _identify(request)

    msgs = [m for m in body.messages if m.content][-MAX_HISTORY:]
    if not msgs or msgs[-1].role != "user":
        raise HTTPException(422, "Tulis pertanyaanmu dulu, ya.")
    if len(msgs[-1].content) > MAX_CHARS:
        raise HTTPException(422, f"Pesanmu terlalu panjang. Ringkas menjadi paling banyak {MAX_CHARS} karakter, ya.")
    # Riwayat percakapan dibatasi agar biaya & beban konteks tetap kecil.
    while msgs and msgs[0].role == "assistant":
        msgs.pop(0)

    key = f"user:{profile['id']}" if profile else f"ip:{client_ip(request)}"
    if not kubi_limiter.allow(key, settings.kubi_rate_limit_per_minute):
        raise HTTPException(429, "Wah, cepat sekali! Tunggu sebentar (±1 menit) sebelum bertanya lagi, ya.")

    name = (profile or {}).get("full_name") or body.name
    system = build_system_prompt(student_name=name, page=body.page, compact=settings.compact_prompt)
    turns: list[dict] = []
    for m in msgs:
        text = m.content[:MAX_CHARS if m.role == "user" else MAX_ASSISTANT_CHARS]
        if turns and turns[-1]["role"] == m.role:
            # mis. pesan sebelumnya gagal terkirim → gabungkan agar peran tetap bergantian
            turns[-1]["content"] += "\n\n" + text
        else:
            turns.append({"role": m.role, "content": text})
    if settings.compact_prompt and not is_math_related(msgs[-1].content):
        return {"reply": OFF_TOPIC_REPLY}
    examples = FEW_SHOT if settings.compact_prompt else []
    payload = [{"role": "system", "content": system}, *examples] + turns
    try:
        reply = client.complete(payload)
    except KubiError as exc:
        raise HTTPException(exc.status, str(exc)) from exc
    return {"reply": reply}
