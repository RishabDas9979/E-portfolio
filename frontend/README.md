# Portfolio desktop (Streamlit)

## Run it

Paste these files into your `frontend` folder (keep the `.streamlit` folder), open it in the VS Code terminal or Windows Terminal, then:

```powershell
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

Run it from inside `frontend`, so Streamlit picks up `.streamlit/config.toml`.

## Connect your backend

Everything goes through `ask(question, history)` in `backend.py`.

**Your backend is Python code.** Import it and return its answer:

```python
from my_backend import answer
return answer(question, history)
```

**Your backend is an API.** Set its address before starting:

```powershell
$env:BACKEND_URL = "http://localhost:8000/chat"
python -m streamlit run app.py
```

or put `BACKEND_URL = "..."` in `.streamlit/secrets.toml` (don't commit that file).

It sends this `POST` body:

```json
{ "message": "What has Rishab built?",
  "history": [{ "role": "user", "content": "..." }, { "role": "assistant", "content": "..." }] }
```

The reply can be JSON (`response`, `reply`, `answer` and similar, or the OpenAI `choices` shape), server-sent events, or plain text. If your API uses other field names, or needs an API key header, change the `requests.post` call in `backend.py`.

The full reply is received first and then typed out on screen.

## Make it yours

| To change | Edit |
| --- | --- |
| Your details, projects, links, suggested questions | `content.json` |
| Resume | put `resume.pdf` in `static/`, then set `"resume": "resume.pdf"` in `content.json` |
| Clock time zone | `"clockTimezone": "Asia/Kolkata"` (empty means the visitor's own time) |
| Wallpapers | replace `static/wallpaper-night.jpg` and `wallpaper-day.jpg` |
| Look and behaviour | `ui/desktop.css`, `ui/desktop.js`, `ui/chat.js`, `ui/snow.js` |

A wallpaper with a different swing position also needs the `SWING` numbers in `ui/desktop.js` updated.

**Exact Rainmeter lettering.** The weekday is drawn with lettering made for this project. To use your Anurati font instead, copy `Anurati-Regular.otf` from your skin (usually under `Documents\Rainmeter\Skins\<skin>\@Resources\Fonts`) into `static/`. It isn't included because its author offers it for personal use only.

## Before you publish

- On a hosted service such as Streamlit Community Cloud, a `localhost` backend can't be reached. Host the API, or import it as Python code.
- If each question costs you money (a paid model API), add a rate limit in your backend.
- The higher-resolution original of your wallpaper will look sharper than the copy taken from your screenshot.
