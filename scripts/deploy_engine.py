"""Put the Python service (backend/) online as a Hugging Face Space, so the Vercel copy of the
app has 3D. See docs/deploy-engine.md.

    npm run engine:deploy -- <your-hf-username>/deep-tank-engine

Needs a Hugging Face sign-in that can write (once: `npm run engine:login`). It
- creates the Space (Docker, public) if it does not exist yet,
- uploads backend/ (the Dockerfile builds it; the first build takes a few minutes),
- sets the Space secret TANK_BACKEND_TOKEN: a new random one, or the value of
  TANK_BACKEND_TOKEN in this shell (so the token Vercel already has keeps working),
- prints the two values to paste into Vercel.
"""

from __future__ import annotations

import os
import re
import secrets
import sys
from pathlib import Path

from huggingface_hub import HfApi

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
SPACE_CARD = """---
title: Deep Tank engine
emoji: 🦈
colorFrom: blue
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
short_description: 3D engine and embeddings for the Deep Tank app
---

"""


def main() -> int:
    if len(sys.argv) != 2 or not re.fullmatch(r"[\w.-]+/[\w.-]+", sys.argv[1]):
        print("Usage: npm run engine:deploy -- <your-hf-username>/deep-tank-engine")
        return 2
    repo = sys.argv[1]
    api = HfApi()
    try:
        who = api.whoami()["name"]
    except Exception:
        print("Not signed in to Hugging Face with a token that can write. Run: npm run engine:login")
        return 1
    print(f"Signed in to Hugging Face as {who}.")

    api.create_repo(repo, repo_type="space", space_sdk="docker", exist_ok=True)
    print(f"Space ready: https://huggingface.co/spaces/{repo}")

    token = os.environ.get("TANK_BACKEND_TOKEN", "").strip()
    new_token = not token
    if new_token:
        token = secrets.token_urlsafe(32)
    api.add_space_secret(repo, "TANK_BACKEND_TOKEN", token)

    api.upload_folder(
        repo_id=repo,
        repo_type="space",
        folder_path=str(BACKEND),
        ignore_patterns=[".venv/*", ".models/*", "**/__pycache__/*", ".pytest_cache/*", "tests/*", "README.md"],
        commit_message="Deploy the Deep Tank engine",
    )
    card = SPACE_CARD + (BACKEND / "README.md").read_text(encoding="utf-8")
    api.upload_file(repo_id=repo, repo_type="space", path_or_fileobj=card.encode("utf-8"), path_in_repo="README.md", commit_message="Space card")

    # The Space's own address, as Hugging Face reports it (or built the way it builds it).
    url = getattr(api.space_info(repo), "host", None) or "https://" + re.sub(r"[^a-z0-9]+", "-", repo.lower()).strip("-") + ".hf.space"
    url = url.rstrip("/")
    print()
    print("Uploaded. Hugging Face is now building the engine (a few minutes the first time):")
    print(f"  https://huggingface.co/spaces/{repo}  (shows 'Running' when it is ready)")
    print(f"  {url}/health  (answers {{\"ok\": true, ...}} when it is ready)")
    print()
    print("In Vercel: Project > Settings > Environment Variables, add these two (Production and Preview), then redeploy:")
    print(f"  TANK_BACKEND_URL   = {url}")
    if new_token:
        print(f"  TANK_BACKEND_TOKEN = {token}")
        print("  (Keep this token private. To deploy again with the same token: TANK_BACKEND_TOKEN=<it> npm run engine:deploy -- " + repo + ")")
    else:
        print("  TANK_BACKEND_TOKEN = the value you already have in Vercel (unchanged)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
