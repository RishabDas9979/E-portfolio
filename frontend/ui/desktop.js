/* The desktop: theme, clock, windows and dock. Uses createSnow and createChat. */

// Weekday lettering: [width, path] on a 100-unit cap height, with one gap per letter.
const GLYPHS = {
  S: [72, "M65 7H31C17 7 7 16 7 28.5S17 50 31 50H34M47 50C60 50 65 60 65 71.5S55 93 41 93H7"],
  U: [74, "M7 0V63C7 81 19 93 37 93C45 93 52 90.5 57 86M67 0V63"],
  N: [76, "M7 100V0M26 28L69 94M69 100V0"],
  D: [74, "M7 0V100M24 7H29C53 7 67 25 67 50S53 93 29 93H24"],
  A: [84, "M5 100L42 8L79 100M33 73H51"],
  Y: [80, "M6 0L40 50L74 0M40 66V100"],
  M: [92, "M7 100V0M85 100V0M26 19L46 56L66 19"],
  O: [86, "M73.2 26.6A36 43 0 0 1 23.4 86.1M12.8 73.4A36 43 0 0 1 62.6 13.9"],
  T: [72, "M0 7H72M36 24V100"],
  E: [66, "M62 7H7V93H62M24 50H54"],
  W: [112, "M6 0L31 93L49 32M63 32L81 93L106 0"],
  H: [74, "M7 0V100M67 0V100M24 50H50"],
  R: [72, "M7 0V100M24 7H42C56 7 65 16 65 29S56 51 42 51H24M42 66L66 100"],
  F: [62, "M7 100V7H60M24 52H50"],
  I: [14, "M7 0V100"],
};

function weekdaySvg(word, gap) {
  let x = 0;
  const paths = [...word].map((letter) => {
    const [width, d] = GLYPHS[letter];
    const path = `<path transform="translate(${x} 0)" d="${d}"/>`;
    x += width + gap;
    return path;
  });
  const total = x - gap + 4;
  return `<svg viewBox="-2 -4 ${total} 108" style="--n:${total / 100}" aria-hidden="true">${paths.join("")}</svg>`;
}

const glyph = (paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const DOCK = {
  chat: ["Ask", "linear-gradient(160deg,#5b93c4,#1f4668)", glyph('<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.500 2.500 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.500Z"/><path d="M12 6.800c.5 2 1.200 2.700 3.200 3.2-2 .5-2.700 1.200-3.200 3.200-.5-2-1.200-2.700-3.200-3.200 2-.5 2.700-1.200 3.200-3.200Z" fill="currentColor" stroke="none"/>')],
  about: ["About", "linear-gradient(160deg,#8a9bb0,#3d4a5c)", glyph('<circle cx="12" cy="8.500" r="3.800"/><path d="M4.500 20c.8-3.800 3.800-5.8 7.500-5.8s6.700 2 7.500 5.800"/>')],
  projects: ["Projects", "linear-gradient(160deg,#4fae9f,#1d5a55)", glyph('<path d="M3.500 7.500a2 2 0 0 1 2-2H9l2 2.500h7.500a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/><path d="M3.500 11h17"/>')],
  experience: ["Experience", "linear-gradient(160deg,#b4936c,#62482f)", glyph('<rect x="3.500" y="7.500" width="17" height="12" rx="2.500"/><path d="M9 7.500V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.500M3.500 13h17M12 12v2.500"/>')],
  resume: ["Resume", "linear-gradient(160deg,#eef2f6,#b6c2ce)", glyph('<path d="M6.500 3.500h7l4.500 4.500v12a.8.8 0 0 1-.8.8H6.800a.8.8 0 0 1-.8-.8V4a.5.5 0 0 1 .5-.5Z"/><path d="M13.500 3.500V8H18M9 12h6M9 15h6M9 18h3.500"/>')],
  contact: ["Contact", "linear-gradient(160deg,#7f8fd6,#343f7d)", glyph('<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="m4.500 7.500 7.500 6 7.500-6"/>')],
  github: ["GitHub", "linear-gradient(160deg,#4a5260,#15191f)", glyph('<path d="m8.500 7-5 5 5 5M15.500 7l5 5-5 5M13.500 5l-3 14"/>')],
  linkedin: ["LinkedIn", "linear-gradient(160deg,#4d8fc9,#174a78)", glyph('<circle cx="7" cy="12" r="3"/><circle cx="17.500" cy="6" r="2.500"/><circle cx="17.500" cy="18" r="2.500"/><path d="m9.700 10.6 5.600-3.300M9.700 13.4l5.600 3.300"/>')],
};

const SIZES = { chat: [960, 640], about: [460, 520], projects: [720, 540], experience: [620, 500], resume: [720, 640], contact: [440, 330] };

// The wallpaper's swing seat, in pixels of the original 1917 x 1038 picture.
const SWING = { width: 1917, height: 1038, left: [724, 694], right: [1106, 681], top: 675, bottom: 735 };

function createDesktop(root, data) {
  const content = data.content;
  const assets = data.assets;
  const links = content.links || {};
  const first = content.name.split(" ")[0];
  const $ = (selector) => root.querySelector(selector);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = escapeHtml;
  const store = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    },
  };
  let snow = null, chat = null, anurati = false, clockStamp = "", topZ = 1, opened = 0;
  const windows = new Map();
  const api = { send: () => {} };

  /* ----- fonts and wallpaper ----- */
  const font = (family, file, weight) =>
    new FontFace(family, `url("${assets}${file}")`, { weight })
      .load()
      .then((face) => document.fonts.add(face))
      .catch(() => {});
  for (const w of ["400", "500", "600"]) font("Inter", `inter-${w}.woff2`, w);
  for (const w of ["600", "700"]) font("Quicksand", `quicksand-${w}.woff2`, w);
  if (data.anurati) {
    font("Anurati", "Anurati-Regular.otf", "400").then(() => {
      anurati = document.fonts.check('20px "Anurati"');
      renderClock();
    });
  }
  $(".wall-night").style.backgroundImage = `url("${assets}wallpaper-night.jpg")`;
  $(".wall-day").style.backgroundImage = `url("${assets}wallpaper-day.jpg")`;

  /* ----- night mode (on unless the visitor switches it off) ----- */
  const nightToggle = $(".night-toggle");
  const isNight = () => root.dataset.theme === "night";
  function setNight(on) {
    root.dataset.theme = on ? "night" : "day";
    nightToggle.setAttribute("aria-checked", String(on));
  }
  setNight(store.get("mac-night", true));
  nightToggle.addEventListener("click", () => {
    setNight(!isNight());
    store.set("mac-night", isNight());
  });

  /* ----- clock ----- */
  function renderClock() {
    const now = new Date();
    const part = (options) => {
      try {
        return new Intl.DateTimeFormat("en-GB", { timeZone: content.clockTimezone || undefined, ...options }).format(now);
      } catch {
        return new Intl.DateTimeFormat("en-GB", options).format(now);
      }
    };
    const weekday = part({ weekday: "long" }).toUpperCase();
    const time = part({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const day = part({ day: "numeric" });
    const month = part({ month: "long" });
    const small = root.clientWidth <= 720;
    const stamp = [weekday, day, month, time, small, anurati].join("|");
    if (stamp === clockStamp) return;
    clockStamp = stamp;
    $(".clock-day").innerHTML = anurati ? `<span class="anurati">${weekday}</span>` : weekdaySvg(weekday, small ? 52 : 88);
    $(".clock-day").setAttribute("aria-label", weekday);
    $(".clock-date").textContent = `${day} ${month.toUpperCase()}, ${part({ year: "numeric" })}.`;
    $(".clock-time").textContent = `- ${time} -`;
    const short = `${part({ weekday: "short" })} ${day} ${part({ month: "short" })} `;
    $(".menu-clock").textContent = small ? time : short + time;
  }

  /* ----- keep the swing between the time and the search bar ----- */
  let view = { scale: 1, ox: 0, oy: 0 };
  function placeSwing() {
    const W = root.clientWidth, H = root.clientHeight;
    if (!W || !H) return;
    const clock = $(".clock");
    const cover = Math.max(W / SWING.width, H / SWING.height);
    const floor = $(".ask-wrap").offsetTop - 28; // room for the snow on the bar
    // On short windows, lift the clock to make room for the seat.
    clock.style.top = "";
    const spare = floor - (SWING.bottom - SWING.top) * cover - 12 - (clock.offsetTop + clock.offsetHeight);
    if (spare < 0) clock.style.top = `${Math.max(36, clock.offsetTop + spare)}px`;
    const middle = (clock.offsetTop + clock.offsetHeight + floor) / 2;
    const seat = (SWING.top + SWING.bottom) / 2;
    // Zoom only as far as needed to move the seat there without leaving a gap at an edge.
    const scale = Math.max(cover, middle / seat, (H - middle) / (SWING.height - seat));
    view = { scale, ox: (W - SWING.width * scale) / 2, oy: middle - seat * scale };
    for (const wall of root.querySelectorAll(".wall")) {
      wall.style.backgroundSize = `${SWING.width * scale}px ${SWING.height * scale}px`;
      wall.style.backgroundPosition = `${view.ox}px ${view.oy}px`;
    }
  }

  /* ----- window contents ----- */
  const tags = (list) => (list?.length ? `<div class="tags">${list.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : "");
  const out = (href, label) => `<a class="link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const work = () =>
    `<ul class="timeline">${(content.experience || [])
      .map(
        (x) => `<li><h3>${esc(x.role)}, ${esc(x.org)}</h3><p class="sub">${esc(x.period)}${x.place ? `, ${esc(x.place.toLowerCase())}` : ""}</p>
        ${x.points?.length ? `<ul>${x.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}</li>`
      )
      .join("")}</ul>`;
  const study = () =>
    `<ul class="timeline">${(content.education || [])
      .map((x) => `<li><h3>${esc(x.school)}</h3><p>${esc(x.degree)}</p><p class="sub">${esc(x.period)}</p></li>`)
      .join("")}</ul>`;
  const folder = '<svg class="folder" viewBox="0 0 42 34" fill="currentColor"><path opacity=".55" d="M2 6a4 4 0 0 1 4-4h9l5 5h16a4 4 0 0 1 4 4v3H2Z"/><rect x="2" y="10" width="38" height="22" rx="4"/></svg>';

  const PAGES = {
    about: () => `<div class="page about">
      <div class="monogram">${esc(content.initials || first[0])}</div>
      <h2>${esc(content.name)}</h2>
      <p class="sub">${esc(content.headline)}</p>
      <p class="sub">${esc(content.location)}</p>
      <p class="body">${esc(content.about)}</p>
      ${tags(content.skills)}
      <button type="button" class="primary" data-ask="Tell me about ${esc(first)}">Ask about ${esc(first)}</button>
    </div>`,
    projects: () => `<div class="page"><ul class="rows">${(content.projects || [])
      .map(
        (p) => `<li>${folder}<div class="grow">
          <h3>${esc(p.name)}</h3>
          <p class="sub">${esc(p.tag)}</p>
          ${p.description ? `<p>${esc(p.description)}</p>` : ""}
          ${tags(p.stack)}
          <div class="actions">${p.link ? out(p.link, "View the code") : ""}<button type="button" class="link" data-ask="Tell me about the ${esc(p.name)}">Ask about this</button></div>
        </div></li>`
      )
      .join("")}</ul></div>`,
    experience: () => `<div class="page"><h4>Work</h4>${work()}<h4>Education</h4>${study()}</div>`,
    resume: () =>
      links.resume
        ? `<div class="pdf-bar">${out(links.download || assets + links.resume, "Download resume (PDF)")}${out(assets + links.resume, "Open in a new tab")}</div>
            <div class="resume-pages">${(content.resume_pages || []).map((src, i) => `<img src="${src}" alt="Resume page ${i + 1}">`).join("")}</div>`
        : `<div class="page"><h2>${esc(content.name)}</h2><p class="sub">${esc(content.headline)}</p>
            <h4>Work</h4>${work()}<h4>Education</h4>${study()}
            <h4>Projects</h4><ul class="timeline">${(content.projects || []).map((p) => `<li><h3>${esc(p.name)}</h3><p class="sub">${esc(p.tag)}</p></li>`).join("")}</ul></div>`,
    contact: () => {
      const rows = [
        links.email && ["Email", `<a href="mailto:${esc(links.email)}">${esc(links.email)}</a>`],
        links.github && ["GitHub", out(links.github, links.github.replace(/^https?:\/\//, ""))],
        links.linkedin && ["LinkedIn", out(links.linkedin, links.linkedin.replace(/^https?:\/\/(www\.)?/, ""))],
      ].filter(Boolean);
      return `<div class="page contact"><h2>Get in touch</h2><dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl></div>`;
    },
  };
  const TITLES = { chat: `Ask about ${first}`, about: `About ${first}`, projects: "Projects", experience: "Experience", resume: "Resume", contact: "Contact" };

  /* ----- window manager ----- */
  function sync() {
    for (const item of root.querySelectorAll(".dock-item[data-open]")) {
      const w = windows.get(item.dataset.open);
      item.classList.toggle("running", Boolean(w && (w.open || w.minimized)));
    }
    root.classList.toggle("has-chat", Boolean(windows.get("chat")?.open));
    snow?.layout();
  }

  function focusWindow(win) {
    win.el.style.zIndex = String(++topZ);
    for (const other of windows.values()) other.el.classList.toggle("inactive", other !== win);
  }

  function buildWindow(id) {
    const el = document.createElement("section");
    el.className = `win win-${id} closing`;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", TITLES[id]);
    el.tabIndex = -1;
    el.innerHTML = `
      <div class="titlebar">
        <div class="lights">
          <button type="button" class="light close" aria-label="Close">×</button>
          <button type="button" class="light min" aria-label="Minimise">−</button>
          <button type="button" class="light max" aria-label="Zoom">+</button>
        </div>
        <div class="win-title">${esc(TITLES[id])}</div>
      </div>
      <div class="win-body"></div>
      <div class="resize"></div>`;
    const W = root.clientWidth, H = root.clientHeight;
    const width = Math.min(SIZES[id][0], W - 32);
    const height = Math.min(SIZES[id][1], H - 140);
    const nudge = id === "chat" ? 0 : ((opened++ % 5) - 2) * 26;
    Object.assign(el.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: `${clamp((W - width) / 2 + nudge, 8, Math.max(8, W - width - 8))}px`,
      top: `${clamp((H - height) / 2 - 20 + nudge, 40, Math.max(40, H - height - 86))}px`,
    });
    $(".windows").appendChild(el);

    const win = { id, el, open: false, minimized: false, restore: null };
    windows.set(id, win);
    const body = el.querySelector(".win-body");
    if (id === "chat") {
      chat = createChat(body, { content, first, notice: data.notice, send: (m) => api.send(m), openApp });
      el.querySelector(".titlebar").insertAdjacentHTML(
        "beforeend",
        `<button type="button" class="tool new-chat" aria-label="New chat" title="New chat">${glyph('<path d="M12 5H6.500a2 2 0 0 0-2 2v10.500a2 2 0 0 0 2 2H17a2 2 0 0 0 2-2V12"/><path d="M17.500 3.800a1.900 1.900 0 0 1 2.700 2.700L13 13.700l-3.500.8.8-3.500Z"/>')}</button>`
      );
      el.querySelector(".new-chat").addEventListener("click", () => chat.reset());
    } else {
      body.innerHTML = PAGES[id]();
    }

    el.addEventListener("pointerdown", () => focusWindow(win));
    el.querySelector(".close").addEventListener("click", () => closeWindow(win));
    el.querySelector(".min").addEventListener("click", () => minimizeWindow(win));
    el.querySelector(".max").addEventListener("click", () => zoomWindow(win));
    dragWindow(win, el.querySelector(".titlebar"));
    resizeWindow(win, el.querySelector(".resize"));
    return win;
  }

  function openApp(id) {
    const win = windows.get(id) || buildWindow(id);
    win.open = true;
    win.minimized = false;
    win.el.hidden = false;
    void win.el.offsetWidth; // start the transition from the hidden state
    win.el.classList.remove("closing", "minimized");
    focusWindow(win);
    sync();
    return win;
  }

  function dismiss(win, className) {
    win.open = false;
    win.el.classList.add(className);
    setTimeout(() => {
      if (!win.open) win.el.hidden = true;
    }, 300);
    sync();
  }
  const closeWindow = (win) => {
    win.minimized = false;
    dismiss(win, "closing");
  };
  function minimizeWindow(win) {
    const icon = root.querySelector(`.dock-item[data-open="${win.id}"]`).getBoundingClientRect();
    const box = win.el.getBoundingClientRect();
    win.el.style.setProperty("--dx", `${icon.left + icon.width / 2 - (box.left + box.width / 2)}px`);
    win.el.style.setProperty("--dy", `${icon.top + icon.height / 2 - (box.top + box.height / 2)}px`);
    win.minimized = true;
    dismiss(win, "minimized");
  }

  function zoomWindow(win) {
    const s = win.el.style;
    win.el.classList.add("zooming");
    if (win.restore) {
      Object.assign(s, win.restore);
      win.restore = null;
    } else {
      win.restore = { left: s.left, top: s.top, width: s.width, height: s.height };
      Object.assign(s, { left: "8px", top: "40px", width: `${root.clientWidth - 16}px`, height: `${root.clientHeight - 126}px` });
    }
    setTimeout(() => win.el.classList.remove("zooming"), 300);
  }

  function track(handle, event, onMove) {
    handle.setPointerCapture(event.pointerId);
    const stop = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  }

  function dragWindow(win, bar) {
    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || root.clientWidth <= 720 || e.button > 0) return;
      const dx = e.clientX - win.el.offsetLeft;
      const dy = e.clientY - win.el.offsetTop;
      track(bar, e, (move) => {
        win.el.style.left = `${clamp(move.clientX - dx, 90 - win.el.offsetWidth, root.clientWidth - 90)}px`;
        win.el.style.top = `${clamp(move.clientY - dy, 33, root.clientHeight - 60)}px`;
        win.restore = null;
      });
    });
    bar.addEventListener("dblclick", (e) => {
      if (!e.target.closest("button") && root.clientWidth > 720) zoomWindow(win);
    });
  }

  function resizeWindow(win, grip) {
    grip.addEventListener("pointerdown", (e) => {
      const width = win.el.offsetWidth - e.clientX;
      const height = win.el.offsetHeight - e.clientY;
      track(grip, e, (move) => {
        win.el.style.width = `${Math.max(320, width + move.clientX)}px`;
        win.el.style.height = `${Math.max(260, height + move.clientY)}px`;
        win.restore = null;
      });
    });
  }

  /* ----- dock ----- */
  const dock = $(".dock");
  const item = ([label, background, icon]) =>
    `<span class="icon" style="background:${background}">${icon}</span><span class="tip">${label}</span>`;
  dock.innerHTML =
    ["chat", "about", "projects", "experience", "resume", "contact"]
      .map((id) => {
        const html = item(DOCK[id]);
        const styled = id === "resume" ? html.replace('class="icon" style="', 'class="icon" style="color:#2b3a4a;') : html;
        return `<button type="button" class="dock-item" data-open="${id}" aria-label="${DOCK[id][0]}">${styled}</button>`;
      })
      .join("") +
    (links.github || links.linkedin ? '<span class="sep"></span>' : "") +
    ["github", "linkedin"]
      .filter((id) => links[id])
      .map((id) => `<a class="dock-item" href="${esc(links[id])}" target="_blank" rel="noopener noreferrer" aria-label="${DOCK[id][0]}">${item(DOCK[id])}</a>`)
      .join("");

  dock.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || root.clientWidth <= 720) return;
    for (const el of dock.querySelectorAll(".dock-item")) {
      const box = el.getBoundingClientRect();
      const near = Math.max(0, 1 - Math.abs(e.clientX - (box.left + box.width / 2)) / 120);
      el.style.setProperty("--s", `${48 + 24 * near * near}px`);
    }
  });
  dock.addEventListener("pointerleave", () => {
    for (const el of dock.querySelectorAll(".dock-item")) el.style.removeProperty("--s");
  });

  /* ----- asking ----- */
  function askAssistant(text) {
    openApp("chat");
    if (text) chat.ask(text);
    if (matchMedia("(pointer: fine)").matches) setTimeout(() => chat.focus(), 60);
  }
  const askInput = $(".ask-input");
  askInput.placeholder = `Ask me anything about ${first}`;
  $(".menu-name").textContent = content.name;
  $(".chips").innerHTML = (content.suggestions || [])
    .map((s) => `<button type="button" data-ask="${esc(s)}">${esc(s)}</button>`)
    .join("");
  $(".ask").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = askInput.value.trim();
    askInput.value = "";
    askAssistant(text);
  });
  root.addEventListener("click", (e) => {
    const ask = e.target.closest("[data-ask]");
    const open = e.target.closest("[data-open]");
    if (ask) askAssistant(ask.dataset.ask);
    else if (open) {
      if (open.dataset.open === "chat") askAssistant("");
      else openApp(open.dataset.open);
    }
  });
  // Keep typing here from triggering Streamlit's keyboard shortcuts.
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const top = [...windows.values()].filter((w) => w.open).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
      if (top) closeWindow(top);
    }
    e.stopPropagation();
  });

  /* ----- snow ----- */
  snow = createSnow({
    root,
    canvas: $("canvas.snow"),
    grab: $(".snow-grab"),
    isNight,
    onGrab: () => $(".snow-hint").classList.add("done"),
    getBar() {
      if (root.classList.contains("has-chat")) return null;
      const box = $(".ask").getBoundingClientRect();
      const origin = root.getBoundingClientRect();
      return box.width ? { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height } : null;
    },
    getSeat() {
      const { scale, ox, oy } = view; // where placeSwing put the wallpaper
      return {
        x0: ox + SWING.left[0] * scale, y0: oy + SWING.left[1] * scale,
        x1: ox + SWING.right[0] * scale, y1: oy + SWING.right[1] * scale,
        max: 7 * scale,
      };
    },
  });
  const snowToggle = $(".snow-toggle");
  function setSnow(on) {
    snowToggle.setAttribute("aria-pressed", String(on));
    $(".snow-hint").hidden = !on;
    snow.setEnabled(on);
  }
  snowToggle.addEventListener("click", () => {
    const on = snowToggle.getAttribute("aria-pressed") !== "true";
    store.set("mac-snow", on);
    setSnow(on);
  });

  /* ----- start ----- */
  function onResize() {
    renderClock();
    placeSwing();
    snow.resize();
  }
  document.fonts.ready.then(onResize);
  new ResizeObserver(onResize).observe(root);
  onResize();
  setSnow(store.get("mac-snow", true));
  const timer = setInterval(() => (root.isConnected ? renderClock() : clearInterval(timer)), 1000);

  api.receive = (reply) => chat?.receive(reply);
  api.openApp = openApp;
  api.chat = () => chat;
  return api;
}

const desktops = new WeakMap();

export default function mount({ parentElement, data, setTriggerValue }) {
  let desktop = desktops.get(parentElement);
  if (!desktop) {
    const root = parentElement.querySelector(".mac");
    if (!root) return;
    desktop = createDesktop(root, data);
    desktops.set(parentElement, desktop);
    parentElement.desktop = desktop;
  }
  desktop.send = (message) => setTriggerValue("ask", message);
  desktop.receive(data.reply);
}
