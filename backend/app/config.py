import os
from functools import lru_cache
from urllib.parse import urlparse

from pydantic import AliasChoices, Field

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore",
                                      populate_by_name=True)

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    # Rahasia server untuk menurunkan password Supabase Auth dari kode siswa.
    # JANGAN diubah setelah ada siswa terdaftar (siswa lama tidak akan bisa login).
    student_password_secret: str = ""
    student_email_domain: str = "siswa.squareadventure.id"

    cors_origins: str = "https://ajengazmiranur.github.io,http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,capacitor://localhost,http://localhost,https://localhost"
    login_rate_limit_per_minute: int = 10

    # ==== AI tutor KUBI ====
    # Bawaan: Groq (gratis tanpa saldo, https://console.groq.com) — cukup isi GROQ_API_KEY.
    # Server lain yang kompatibel OpenAI Chat Completions juga bisa (mis. Ollama lokal:
    # AI_BASE_URL=http://localhost:11434/v1). Nama lama DEEPSEEK_* tetap diterima.
    ai_base_url: str = Field("https://api.groq.com/openai/v1",
                             validation_alias=AliasChoices("AI_BASE_URL", "DEEPSEEK_BASE_URL"))
    ai_model: str = Field("openai/gpt-oss-120b", validation_alias=AliasChoices("AI_MODEL", "DEEPSEEK_MODEL"))
    # Model cadangan (pisahkan koma), dicoba berurutan bila model utama kena batas kuota (429) atau gangguan.
    # Tiap model Groq punya kuota sendiri. Kosongkan untuk mematikan.
    ai_fallback_model: str = Field("openai/gpt-oss-20b,qwen/qwen3.8-27b", validation_alias=AliasChoices("AI_FALLBACK_MODEL"))
    # RAHASIA — hanya di backend/.env atau Environment Variables Vercel. Jangan di frontend/GitHub.
    ai_api_key: str = Field("", validation_alias=AliasChoices("GROQ_API_KEY", "AI_API_KEY", "DEEPSEEK_API_KEY"))
    ai_timeout_seconds: float = Field(60.0, validation_alias=AliasChoices("AI_TIMEOUT_SECONDS", "DEEPSEEK_TIMEOUT_SECONDS"))
    kubi_max_tokens: int = 700
    kubi_temperature: float = 0.6
    # auto = prompt ringkas untuk model lokal kecil, lengkap untuk layanan cloud.
    kubi_prompt_style: str = "auto"
    # Izinkan pengguna Mode Tamu (tanpa login) memakai KUBI. Tetap dibatasi rate limit per IP.
    kubi_allow_guest: bool = True
    kubi_rate_limit_per_minute: int = 12

    # true = backend berada di balik proxy tepercaya (Vercel). Otomatis aktif di Vercel (env VERCEL=1).
    trust_proxy_headers: bool = False

    @property
    def behind_proxy(self) -> bool:
        return self.trust_proxy_headers or os.environ.get("VERCEL") == "1"

    @property
    def is_local_ai(self) -> bool:
        host = (urlparse(self.ai_base_url.strip()).hostname or "").lower()
        return host in {"localhost", "127.0.0.1", "::1", "0.0.0.0", "host.docker.internal"}

    @property
    def is_kubi_configured(self) -> bool:
        if not (self.ai_base_url.strip() and self.ai_model.strip()):
            return False
        if self.is_local_ai:
            return True
        key = self.ai_api_key.strip()
        # Placeholder dari .env.example ("isi-...") dianggap belum diisi.
        return bool(key) and not key.lower().startswith("isi-")

    @property
    def compact_prompt(self) -> bool:
        style = self.kubi_prompt_style.strip().lower()
        return style == "ringkas" or (style == "auto" and self.is_local_ai)

    @property
    def is_configured(self) -> bool:
        return all([self.supabase_url, self.supabase_anon_key,
                    self.supabase_service_role_key, self.student_password_secret])

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
