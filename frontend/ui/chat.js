/* The chat window: messages, markdown, typing effect. */
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function inlineMarkdown(escaped) {
  const code = [];
  const link = (href, label) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  return escaped
    .replace(/`([^`]+)`/g, (_, c) => `\u0001${code.push(c) - 1}\u0001`)
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, (_, label, href) => link(href, label))
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]*[^\s<).,;:])/g, (_, lead, href) => lead + link(href, href))
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/\u0001(\d+)\u0001/g, (_, i) => `<code>${code[i]}</code>`);
}

function markdown(source) {
  const out = [];
  let para = [], list = null, code = null;
  const flush = () => {
    if (para.length) out.push(`<p>${inlineMarkdown(para.join("\n")).replace(/\n/g, "<br>")}</p>`);
    if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inlineMarkdown(i)}</li>`).join("")}</${list.tag}>`);
    para = [];
    list = null;
  };
  const codeBlock = (lines) =>
    `<pre><button type="button" class="copy-code">Copy</button><code>${escapeHtml(lines.join("\n"))}</code></pre>`;

  for (const raw of String(source).replace(/\r/g, "").split("\n")) {
    if (code) {
      if (/^\s*```/.test(raw)) {
        out.push(codeBlock(code));
        code = null;
      } else code.push(raw);
      continue;
    }
    const line = escapeHtml(raw);
    let m;
    if (/^\s*```/.test(raw)) {
      flush();
      code = [];
    } else if ((m = line.match(/^\s*#{1,4}\s+(.*)/))) {
      flush();
      out.push(`<h4>${inlineMarkdown(m[1])}</h4>`);
    } else if ((m = line.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/))) {
      const tag = m[1] ? "ol" : "ul";
      if (para.length || (list && list.tag !== tag)) flush();
      list = list || { tag, items: [] };
      list.items.push(m[2]);
    } else if (!line.trim()) {
      flush();
    } else {
      if (list) flush();
      para.push(line);
    }
  }
  if (code) out.push(codeBlock(code));
  flush();
  return out.join("");
}

const SPARK = '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5c.7 3.6 2.900 5.800 6.500 6.500-3.600.7-5.800 2.900-6.500 6.500-.7-3.600-2.900-5.800-6.500-6.500C5.100 7.300 7.300 5.100 8 1.500Z"/></svg>';

function createChat(body, { content, first, notice, send, openApp }) {
  const suggestions = content.suggestions || [];
  const options = suggestions.map((s) => `<button type="button" data-q="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join("");
  body.innerHTML = `
    <aside class="side">
      <p>Try asking</p>${options}
      <p>Browse</p>
      <button type="button" data-app="projects">Projects</button>
      <button type="button" data-app="experience">Experience</button>
      <button type="button" data-app="resume">Resume</button>
      <button type="button" data-app="contact">Contact</button>
    </aside>
    <div class="conv">
      <div class="log" role="log" aria-live="polite"></div>
      <form class="composer">
        <textarea id="chat-input" rows="1" maxlength="1000" aria-label="Message" placeholder="Ask about ${escapeHtml(first)}"></textarea>
        <button type="submit" class="send" aria-label="Send"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3.5M4 7l4-4 4 4"/></svg></button>
        <button type="button" class="stop" aria-label="Stop" hidden><svg viewBox="0 0 16 16" fill="currentColor"><rect x="3.5" y="3.5" width="9" height="9" rx="1.8"/></svg></button>
      </form>
      <p class="fine">${escapeHtml(notice || "Answers are written by AI and can be wrong.")}</p>
    </div>`;

  const log = body.querySelector(".log");
  const form = body.querySelector(".composer");
  const input = form.querySelector("textarea");
  const sendButton = form.querySelector(".send");
  const stopButton = form.querySelector(".stop");
  let history = [], waiting = null, typing = null, follow = true;

  const scroll = () => {
    if (follow) log.scrollTop = log.scrollHeight;
  };
  log.addEventListener("scroll", () => {
    follow = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  });

  function hello() {
    log.innerHTML = `
      <div class="hello">
        <h2>Hi, I'm ${escapeHtml(first)}'s assistant</h2>
        <p>Ask about projects, the internship or studies.</p>
        <div class="starters">${options}</div>
      </div>`;
  }

  function busy(on) {
    sendButton.hidden = on;
    stopButton.hidden = !on;
  }

  function addUser(text) {
    log.querySelector(".hello")?.remove();
    const el = document.createElement("div");
    el.className = "msg user";
    el.innerHTML = '<div class="bubble"></div>';
    el.firstChild.textContent = text;
    log.appendChild(el);
    return el;
  }

  function addBot(html) {
    const el = document.createElement("div");
    el.className = "msg bot";
    el.innerHTML = `<div class="avatar">${SPARK}</div><div class="answer">${html}</div>`;
    log.appendChild(el);
    return el.lastElementChild;
  }

  function complete(answer, text) {
    answer.innerHTML = markdown(text) || '<p class="muted">No answer came back.</p>';
    if (text) answer.insertAdjacentHTML("beforeend", '<button type="button" class="copy">Copy</button>');
  }

  function fail(message) {
    const { answer, text, user } = waiting;
    clearTimeout(waiting.timer);
    waiting = null;
    history.pop();
    busy(false);
    answer.innerHTML = `<p class="error">${escapeHtml(message)}</p><button type="button" class="retry">Try again</button>`;
    answer.querySelector(".retry").onclick = () => {
      if (waiting || typing) return;
      user.remove();
      answer.closest(".msg").remove();
      ask(text);
    };
    scroll();
  }

  function ask(raw) {
    const text = String(raw).trim();
    if (!text || waiting || typing) return false;
    const user = addUser(text);
    const answer = addBot('<span class="dots"><i></i><i></i><i></i></span>');
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    waiting = { id, answer, text, user, timer: setTimeout(() => fail("The answer took too long."), 120000) };
    const earlier = history.slice(-10);
    history.push({ role: "user", content: text });
    follow = true;
    busy(true);
    scroll();
    send({ id, text, history: earlier });
    return true;
  }

  function typeOut(answer, full) {
    const duration = Math.min(2600, 250 + full.length * 9);
    const start = performance.now();
    const state = { shown: "", frame: 0 };
    state.finish = () => {
      cancelAnimationFrame(state.frame);
      typing = null;
      complete(answer, state.shown);
      history.push({ role: "assistant", content: state.shown });
      busy(false);
      scroll();
    };
    const step = (now) => {
      const part = Math.min(1, Math.max(0, (now - start) / duration));
      state.shown = full.slice(0, Math.ceil(full.length * part));
      if (part >= 1) return state.finish();
      answer.innerHTML = markdown(state.shown);
      const tail = answer.lastElementChild;
      const target = tail?.matches("ul, ol") ? tail.lastElementChild : tail?.matches("p, h4") ? tail : answer;
      target.insertAdjacentHTML("beforeend", '<span class="caret"></span>');
      scroll();
      state.frame = requestAnimationFrame(step);
    };
    typing = state;
    state.frame = requestAnimationFrame(step);
  }

  function receive(reply) {
    if (!waiting || !reply || reply.id !== waiting.id) return;
    if (reply.error) return fail(reply.error);
    clearTimeout(waiting.timer);
    const { answer } = waiting;
    waiting = null;
    typeOut(answer, String(reply.text ?? ""));
  }

  function stop() {
    if (typing) return typing.finish();
    if (!waiting) return;
    clearTimeout(waiting.timer);
    waiting.answer.innerHTML = '<p class="muted">Stopped.</p>';
    waiting = null;
    history.pop();
    busy(false);
  }

  function reset() {
    stop();
    history = [];
    hello();
  }

  function restore(saved) {
    if (!saved?.length) return;
    history = saved;
    log.innerHTML = "";
    for (const turn of saved) {
      if (turn.role === "user") addUser(turn.content);
      else complete(addBot(""), turn.content);
    }
  }

  function grow() {
    input.style.height = "auto";
    input.style.height = `${Math.min(140, input.scrollHeight)}px`;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (ask(input.value)) {
      input.value = "";
      grow();
    }
  });
  input.addEventListener("input", grow);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  stopButton.addEventListener("click", stop);
  body.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.q) ask(button.dataset.q);
    if (button.dataset.app) openApp(button.dataset.app);
    if (button.matches(".copy, .copy-code")) {
      const source = button.matches(".copy") ? button.parentElement : button.nextElementSibling;
      const clone = source.cloneNode(true);
      clone.querySelectorAll("button").forEach((b) => b.remove());
      navigator.clipboard
        ?.writeText(clone.innerText || clone.textContent)
        .then(() => {
          button.textContent = "Copied";
          setTimeout(() => (button.textContent = "Copy"), 1400);
        })
        .catch(() => (button.textContent = "Couldn't copy"));
    }
  });

  hello();
  return { ask, receive, reset, restore, history: () => history, focus: () => input.focus() };
}
