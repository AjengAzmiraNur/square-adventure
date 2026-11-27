"""Titik masuk Vercel (Serverless Function Python).

Satu proyek Vercel menyajikan:
- tampilan web (frontend/dist, hasil `vite build`) di  https://<proyek>.vercel.app/
- backend FastAPI (backend/app) di                      https://<proyek>.vercel.app/api/...

vercel.json mengarahkan semua /api/... ke berkas ini; FastAPI tetap menerima path aslinya
(mis. /api/kubi/chat), jadi kode backend tidak perlu diubah.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from app.main import app  # noqa: E402,F401  (diekspor untuk runtime Python Vercel)
