"""Shared helpers: paths, .env loading and polite HTTP requests."""
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).parent
DATA = ROOT / "data"
CATALOG = DATA / "catalog.json"
EMBEDDINGS = DATA / "embeddings.json"
USER_AGENT = "InfiniteMediaPrototype/0.1 (python-urllib)"


def load_json(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def save_json(path, value):
    """Write to a temp file first, so stopping midway never corrupts the data."""
    path.parent.mkdir(exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def api_key():
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"]
    env = ROOT / ".env"
    for line in env.read_text(encoding="utf-8").splitlines() if env.exists() else []:
        name, _, value = line.partition("=")
        if name.strip() == "GEMINI_API_KEY" and value.strip():
            return value.strip()
    raise SystemExit("Add GEMINI_API_KEY to .env (see .env.example).")


def fetch_json(url, body=None, headers=None, retries=3, wait=5):
    """GET, or POST if body is given. Retries when rate limited or the server fails."""
    data = json.dumps(body).encode() if body is not None else None
    headers = {"User-Agent": USER_AGENT, "Content-Type": "application/json", **(headers or {})}
    for attempt in range(retries + 1):
        pause = wait * 2**attempt
        try:
            request = urllib.request.Request(url, data=data, headers=headers)
            with urllib.request.urlopen(request, timeout=90) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            detail = error.read().decode(errors="replace")[:500]
            if error.code not in (429, 500, 502, 503, 504) or attempt == retries:
                raise RuntimeError(f"HTTP {error.code}: {detail}") from None
            asked = error.headers.get("Retry-After", "")
            pause = max(pause, int(asked) if asked.isdigit() else 0)
        except (urllib.error.URLError, TimeoutError) as error:
            if attempt == retries:
                raise RuntimeError(f"Request failed: {error}") from None
        print(f"  Busy, trying again in {pause}s", flush=True)
        time.sleep(pause)
