"""Mac-style portfolio. Run with:  streamlit run app.py"""

from __future__ import annotations

import traceback
from pathlib import Path

import streamlit as st

import backend
import resume_sync

ROOT = Path(__file__).parent
CONTENT = resume_sync.site_content(ROOT)
MAX_QUESTION_CHARS = 1000
MAX_HISTORY_TURNS = 10

st.set_page_config(page_title=CONTENT["name"], page_icon="🌙", layout="wide")

# Hide Streamlit's own header and padding so the desktop fills the window.
st.html(
    """<style>
    header[data-testid="stHeader"], [data-testid="stToolbar"],
    [data-testid="stDecoration"], [data-testid="stStatusWidget"] { display: none !important; }
    .stApp { background: #060a0f; }
    .block-container { padding: 0 !important; max-width: none !important; }
    [data-stale="true"] { opacity: 1 !important; }
    </style>"""
)


def read_ui(*names: str) -> str:
    return "\n".join((ROOT / "ui" / n).read_text(encoding="utf-8") for n in names)


desktop = st.components.v2.component(
    "mac_desktop",
    html=read_ui("desktop.html"),
    css=read_ui("desktop.css"),
    js=read_ui("snow.js", "chat.js", "desktop.js"),
)


def answer_question() -> None:
    """Runs when a visitor sends a message from the chat window."""
    event = st.session_state["mac"].ask
    if not event:
        return
    question = str(event.get("text", ""))[:MAX_QUESTION_CHARS]
    history = [
        {"role": turn.get("role"), "content": str(turn.get("content", ""))}
        for turn in list(event.get("history", []))[-MAX_HISTORY_TURNS:]
        if turn.get("role") in ("user", "assistant")
    ]
    try:
        reply = {"id": event["id"], "text": str(backend.ask(question, history))}
    except Exception:
        traceback.print_exc()  # the real error shows in your terminal
        reply = {"id": event["id"], "error": "The assistant couldn't answer just now."}
    st.session_state.reply = reply


desktop(
    key="mac",
    data={
        "content": CONTENT,
        "assets": "app/static/",
        "anurati": (ROOT / "static" / "Anurati-Regular.otf").exists(),
        "reply": st.session_state.get("reply"),
    },
    on_ask_change=answer_question,
)
