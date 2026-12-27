"""Connect your backend here. app.py only calls ask()."""

from __future__ import annotations

import json
import os

import requests
import streamlit as st

# Where backend/main.py is served. Override with BACKEND_URL if it moves.
DEFAULT_URL = "http://localhost:8000/chat"


def ask(question: str, history: list[dict]) -> str:
    """Send the question to the FastAPI /chat endpoint and return its answer.

    history is not sent: /chat only accepts a question.
    """
    url = _setting("BACKEND_URL") or DEFAULT_URL
    response = requests.post(url, json={"question": question}, timeout=90)
    response.raise_for_status()
    return _read_reply(response)


def _setting(name: str) -> str:
    """Read from .streamlit/secrets.toml, then from environment variables."""
    try:
        if name in st.secrets:
            return str(st.secrets[name])
    except Exception:  # there is no secrets file
        pass
    return os.environ.get(name, "")


def _read_reply(response: requests.Response) -> str:
    """Pull the answer text out of JSON, server-sent events or plain text."""
    kind = response.headers.get("content-type", "")

    if "application/json" in kind:
        found = _find_text(response.json())
        if found is None:
            raise ValueError(f"No reply text found in: {response.text[:300]}")
        return found

    response.encoding = "utf-8"
    if "text/event-stream" in kind:
        parts = []
        for line in response.text.splitlines():
            if not line.startswith("data:"):
                continue
            chunk = line[5:].removeprefix(" ")
            if chunk.strip() == "[DONE]":
                break
            try:
                found = _find_text(json.loads(chunk))
                parts.append(found if found is not None else "")
            except json.JSONDecodeError:
                parts.append(chunk)
        return "".join(parts)

    return response.text


def _find_text(value) -> str | None:
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return _find_text(value[0]) if value else None
    if not isinstance(value, dict):
        return None
    for key in (
        "reply", "response", "answer", "output", "content", "text", "token",
        "message", "result", "delta", "choices", "data",
    ):
        if value.get(key) is not None:
            found = _find_text(value[key])
            if found is not None:
                return found
    return None
