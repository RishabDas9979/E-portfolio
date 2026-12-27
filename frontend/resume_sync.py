"""Keep the site in step with backend/resume.pdf, the only copy you edit."""

from __future__ import annotations

import json
import shutil
import traceback
from pathlib import Path

import requests
import streamlit as st

import backend


@st.cache_data(show_spinner=False)
def _parsed_resume(url: str, modified: float) -> dict:
    """Ask the backend once per version of the PDF (`modified` is the cache key)."""
    response = requests.get(url, timeout=90)
    response.raise_for_status()
    return response.json()


def _known(text: str, entries: list[dict], key: str) -> dict | None:
    """The content.json entry that this line from the resume refers to."""
    for entry in entries:
        if entry[key].lower() in text.lower():
            return entry
    return None


def _project(line: str, known: list[dict]) -> dict:
    found = _known(line, known, "name")
    if found:
        return found
    name, _, detail = line.replace(" – ", ": ").replace(" - ", ": ").partition(": ")
    return {"name": name, "tag": "", "description": detail, "stack": [], "link": ""}


def site_content(root: Path) -> dict:
    """content.json, updated with what the backend reads from the resume."""
    content = json.loads((root / "content.json").read_text(encoding="utf-8"))
    source = root.parent / "backend" / "resume.pdf"
    if not source.is_file():
        print(f"Resume not found at {source}; showing content.json as it is.")
        return content

    modified = source.stat().st_mtime
    copy = root / "static" / "resume.pdf"
    if not copy.is_file() or copy.stat().st_mtime != modified:
        shutil.copy2(source, copy)
    content["links"]["resume"] = "resume.pdf"

    chat_url = backend._setting("BACKEND_URL") or backend.DEFAULT_URL
    base = chat_url.rsplit("/", 1)[0]
    content["links"]["download"] = base + "/resume/download"
    try:
        resume = _parsed_resume(base + "/resume", modified)
    except Exception:
        traceback.print_exc()  # backend not running: keep what content.json says
        return content

    if resume.get("projects"):
        content["projects"] = [_project(p, content["projects"]) for p in resume["projects"]]
    if resume.get("experiences"):
        content["experience"] = [
            {
                "role": x.get("role") or "",
                "org": x.get("company") or "",
                "place": "",
                "period": x.get("duration") or "",
                "points": [x["description"]] if x.get("description") else [],
            }
            for x in resume["experiences"]
        ]
    if resume.get("education"):
        content["education"] = [
            _known(e, content["education"], "school") or {"school": e, "degree": "", "period": ""}
            for e in resume["education"]
        ]
    if resume.get("skills"):
        content["skills"] = resume["skills"][:16]
    if resume.get("email"):
        content["links"]["email"] = resume["email"]
    return content
