"""Test titik masuk Vercel satu domain (api/index.py + vercel.json)."""

import json
import re
import runpy
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]


def test_api_index_exposes_fastapi_app():
    app = runpy.run_path(str(ROOT / "api" / "index.py"))["app"]
    paths = {r.path for r in app.routes}
    assert {"/api/health", "/api/kubi/chat", "/api/auth/login"} <= paths
    assert TestClient(app).get("/api/health").json()["status"] == "ok"


def test_vercel_json_serves_frontend_and_api_on_one_domain():
    cfg = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    assert cfg["outputDirectory"] == "frontend/dist"
    assert {"source": "/api/(.*)", "destination": "/api/index"} in cfg["rewrites"]
    fn = cfg["functions"]["api/index.py"]
    assert "backend/app/**" in fn["includeFiles"] and "frontend/**" in fn["excludeFiles"]


def _pins(path: Path) -> dict[str, str]:
    out = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^([A-Za-z0-9_.-]+)(\[[^\]]*\])?==(\S+)", line.strip())
        if m:
            out[m.group(1).lower()] = m.group(3)
    return out


def test_root_requirements_match_backend():
    root, backend = _pins(ROOT / "requirements.txt"), _pins(ROOT / "backend" / "requirements.txt")
    backend.pop("uvicorn", None)
    assert root == backend
