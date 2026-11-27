from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    # Rahasia server untuk menurunkan password Supabase Auth dari kode siswa.
    # JANGAN diubah setelah ada siswa terdaftar (siswa lama tidak akan bisa login).
    student_password_secret: str = ""
    student_email_domain: str = "siswa.squareadventure.id"

    cors_origins: str = "https://ajengazmiranur.github.io,http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,capacitor://localhost,http://localhost,https://localhost"
    login_rate_limit_per_minute: int = 10

    # AI tutor KUBI (DeepSeek). API key RAHASIA — hanya di backend/.env atau secret hosting.
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-chat"
    deepseek_timeout_seconds: float = 45.0
    kubi_max_tokens: int = 700
    kubi_temperature: float = 0.6
    # Izinkan pengguna Mode Tamu (tanpa login) memakai KUBI. Tetap dibatasi rate limit per IP.
    kubi_allow_guest: bool = True
    kubi_rate_limit_per_minute: int = 12

    @property
    def is_kubi_configured(self) -> bool:
        key = self.deepseek_api_key.strip()
        # Placeholder dari .env.example ("isi-...") dianggap belum diisi.
        return bool(key) and not key.lower().startswith("isi-")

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
