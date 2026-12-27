/* Snow that settles on the search bar and the swing. Grab it and throw it. */
function createSnow({ root, canvas, grab, getBar, getSeat, isNight, onGrab }) {
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STEP = 4; // width of one snow column, px
  const GRAVITY = 1300;
  const TAU = Math.PI * 2;

  let W = 0, H = 0, time = 0, nextLayout = 0, last = 0, raf = 0, enabled = false;
  let bar = null, seat = null, held = null, trail = [];
  let pile = new Float32Array(0);
  const seatSnow = Float32Array.from({ length: 48 }, (_, i) => 2.2 + Math.sin(i * 0.5) * 0.8);
  const flakes = [], shots = [], bits = [], splats = [];
  const men = [
    { fx: 0.11, size: 1, look: "scarf", alive: true, back: 0, born: -9 },
    { fx: 0.89, size: 0.82, look: "hat", alive: true, back: 0, born: -9 },
  ];

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const maxPile = () => (W < 720 ? 15 : 22);
  const manScale = () => (W < 720 ? 0.75 : 1);

  function newFlake(f = {}, anywhere = false) {
    f.x = rand(-20, W + 20);
    f.y = anywhere ? rand(0, H) : rand(-40, -5);
    f.r = Math.random() < 0.85 ? rand(0.7, 1.7) : rand(2, 3);
    f.vy = 16 + f.r * rand(12, 20);
    f.phase = rand(0, TAU);
    f.drift = rand(6, 22);
    f.lands = Math.random() < 0.55;
    return f;
  }

  /* ----- surfaces ----- */
  function edgeLimit(px, b) {
    return maxPile() * clamp(Math.min(px, b.w - px) / (b.h * 0.7), 0, 1);
  }
  function barTop(px) {
    const r = bar.h / 2;
    const d = clamp(Math.min(px, bar.w - px), 0, r);
    return bar.y + r - Math.sqrt(r * r - (r - d) * (r - d));
  }
  const column = (x) => clamp(Math.round((x - bar.x) / STEP), 0, pile.length - 1);
  const surfaceY = (x) => barTop(x - bar.x) - pile[column(x)];
  const seatY = (x) => seat.y0 + ((x - seat.x0) / (seat.x1 - seat.x0)) * (seat.y1 - seat.y0);
  const seatIndex = (x) => clamp(Math.round(((x - seat.x0) / (seat.x1 - seat.x0)) * 47), 0, 47);

  function addSnow(x, amount, radius) {
    if (!bar) return;
    const from = column(x - radius), to = column(x + radius);
    for (let i = from; i <= to; i++) {
      const k = 1 - Math.abs(bar.x + i * STEP - x) / radius;
      if (k > 0) pile[i] = clamp(pile[i] + amount * k, 0, edgeLimit(i * STEP, bar));
    }
  }
  function addSeatSnow(x, amount, radius) {
    for (let i = 0; i < 48; i++) {
      const sx = seat.x0 + (i / 47) * (seat.x1 - seat.x0);
      const k = 1 - Math.abs(sx - x) / radius;
      if (k > 0) seatSnow[i] = Math.min(seat.max * clamp(Math.min(i, 47 - i) / 3, 0, 1), seatSnow[i] + amount * k);
    }
  }
  // Clear the snow a held ball is dragged through; the ball grows by what it picks up.
  function scoop(from, to) {
    if (!bar || !held || held.man) return;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / STEP));
    let taken = 0;
    for (let s = 0; s <= steps; s++) {
      const x = from.x + ((to.x - from.x) * s) / steps;
      const y = from.y + ((to.y - from.y) * s) / steps;
      if (x < bar.x || x > bar.x + bar.w || y < surfaceY(x) - 24 || y > bar.y + bar.h) continue;
      for (let i = column(x - 16); i <= column(x + 16); i++) {
        taken += pile[i];
        pile[i] = 0;
      }
    }
    held.r = Math.min(22, held.r + taken * 0.012);
  }
  function relax() {
    for (let i = 0; i < pile.length - 1; i++) {
      const d = pile[i] - pile[i + 1];
      if (Math.abs(d) > 2.4) {
        const move = (Math.abs(d) - 2.4) * 0.25 * Math.sign(d);
        pile[i] -= move;
        pile[i + 1] += move;
      }
    }
  }

  function layout() {
    const next = getBar();
    if (next && (!bar || Math.abs(next.w - bar.w) > 1)) {
      const n = Math.ceil(next.w / STEP) + 1;
      const old = pile;
      pile = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const src = old.length
          ? old[Math.round((i / (n - 1)) * (old.length - 1))]
          : maxPile() * (0.55 + 0.2 * Math.sin(i * 0.17) + 0.1 * Math.sin(i * 0.47 + 2));
        pile[i] = Math.min(src, edgeLimit(i * STEP, next));
      }
    }
    bar = next;
    seat = getSeat();
    // Leave the swing bare when the search bar or its snow would cover it.
    if (bar && seat.y0 > bar.y - maxPile() - 10 && seat.x1 > bar.x && seat.x0 < bar.x + bar.w) seat = null;
    placeGrab();
  }

  function placeGrab() {
    grab.hidden = !(enabled && bar);
    if (grab.hidden) return;
    Object.assign(grab.style, {
      left: `${bar.x - 8}px`, top: `${bar.y - 70}px`, width: `${bar.w + 16}px`, height: "72px",
    });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = root.clientWidth;
    H = root.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = reduced ? 0 : Math.round(clamp((W * H) / 11000, 50, 170));
    while (flakes.length < want) flakes.push(newFlake({}, true));
    flakes.length = want;
    layout();
    if (enabled) draw();
  }

  /* ----- effects ----- */
  function burst(x, y, count, speed) {
    for (let i = 0; i < count; i++) {
      bits.push({ x, y, vx: rand(-speed, speed), vy: rand(-speed, speed * 0.35), r: rand(1, 3.4), t: 0, life: rand(0.45, 1.05) });
    }
  }
  function splat(x, y, r) {
    const blobs = [{ dx: 0, dy: 0, r: r * 1.15 }];
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU), d = rand(r * 0.4, r * 2.4);
      blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rand(1.2, r * 0.55) });
    }
    const drips = Array.from({ length: 4 }, () => ({ dx: rand(-r, r), max: rand(18, 60), w: rand(2, 4.5), speed: rand(0.5, 1.3) }));
    splats.push({ x, y, blobs, drips, t: 0 });
    burst(x, y, 10, 160);
  }

  /* ----- snowmen ----- */
  const manSize = (m) => m.size * manScale();
  const manBase = (m) => {
    const x = bar.x + m.fx * bar.w;
    return { x, y: surfaceY(x) + 4 };
  };
  function knockDown(m) {
    m.alive = false;
    m.back = time + 3.5;
  }
  function revive(m) {
    m.alive = true;
    m.born = time;
    m.back = 0;
  }

  /* ----- simulation ----- */
  function land(s) {
    const speed = Math.hypot(s.vx, s.vy);
    if (s.man && speed < 520) {
      s.man.fx = clamp((s.x - bar.x) / bar.w, 0.07, 0.93);
      revive(s.man);
      burst(s.x, surfaceY(s.x), 6, 70);
      return;
    }
    addSnow(s.x, s.r * 0.9, s.r * 2.6);
    burst(s.x, surfaceY(s.x), 14, Math.min(240, speed * 0.3) + 40);
    if (s.man) knockDown(s.man);
  }

  function hitSnowman(s) {
    if (!bar || Math.hypot(s.vx, s.vy) < 260) return false;
    for (const m of men) {
      if (!m.alive || m === s.man) continue;
      const k = manSize(m), p = manBase(m);
      if (Math.hypot(s.x - p.x, s.y - (p.y - 24 * k)) < s.r + 14 * k) {
        burst(p.x, p.y - 24 * k, 40, 270);
        burst(s.x, s.y, 10, 170);
        knockDown(m);
        if (s.man) knockDown(s.man);
        return true;
      }
    }
    return false;
  }

  function stepShot(s, dt) {
    const prevY = s.y;
    s.vy += GRAVITY * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += (s.vx * dt) / 45;
    if (Math.random() < 0.6) bits.push({ x: s.x, y: s.y, vx: rand(-20, 20), vy: rand(-10, 30), r: rand(0.8, 2), t: 0, life: 0.35 });

    if (s.x < s.r || s.x > W - s.r || (s.y < 32 + s.r && s.vy < 0)) {
      splat(clamp(s.x, s.r, W - s.r), Math.max(s.y, 32 + s.r), s.r);
    } else if (hitSnowman(s)) {
      return true;
    } else if (s.vy > 0 && bar && s.x > bar.x + 6 && s.x < bar.x + bar.w - 6 && s.y + s.r * 0.5 >= surfaceY(s.x) && prevY < bar.y + 2) {
      land(s);
      return true;
    } else if (s.vy > 0 && seat && s.x > seat.x0 && s.x < seat.x1 && prevY + s.r * 0.5 < seatY(s.x) && s.y + s.r * 0.5 >= seatY(s.x)) {
      addSeatSnow(s.x, s.r * 0.6, s.r * 3);
      burst(s.x, seatY(s.x), 14, 150);
    } else if (s.y > H - 8) {
      burst(s.x, H - 8, 18, 220);
    } else {
      return false;
    }
    if (s.man) knockDown(s.man);
    return true;
  }

  function update(dt) {
    time += dt;
    if (time > nextLayout) {
      layout();
      nextLayout = time + 0.25;
    }
    for (const f of flakes) {
      const py = f.y;
      f.y += f.vy * dt;
      f.x += Math.sin(time * 0.9 + f.phase) * f.drift * dt;
      if (f.lands && bar && f.x > bar.x && f.x < bar.x + bar.w) {
        const sy = surfaceY(f.x);
        if (py < sy && f.y >= sy) {
          addSnow(f.x, f.r * 0.35, 12);
          newFlake(f);
          continue;
        }
      }
      if (f.lands && seat && f.x > seat.x0 && f.x < seat.x1) {
        const sy = seatY(f.x) - seatSnow[seatIndex(f.x)];
        if (py < sy && f.y >= sy) {
          addSeatSnow(f.x, f.r * 0.25, 14);
          newFlake(f);
          continue;
        }
      }
      if (f.y > H + 4) newFlake(f);
    }
    if (bar && pile.length) {
      let total = 0;
      for (const v of pile) total += v;
      if (!held && total / pile.length < maxPile() * 0.45) addSnow(bar.x + rand(30, bar.w - 30), 16 * dt, 70);
      relax();
    }
    if (held && !held.man && held.r < 15) held.r = Math.min(15, held.r + 8 * dt);
    for (let i = shots.length - 1; i >= 0; i--) if (stepShot(shots[i], dt)) shots.splice(i, 1);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.t += dt;
      b.vy += 650 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.t > b.life) bits.splice(i, 1);
    }
    for (let i = splats.length - 1; i >= 0; i--) if ((splats[i].t += dt) > 4) splats.splice(i, 1);
    for (const m of men) if (!m.alive && m.back && time > m.back) revive(m);
  }

  /* ----- drawing ----- */
  function disc(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  function snowball(x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#bfd3e8");
    ctx.fillStyle = g;
    disc(x, y, r);
  }

  function snowman(x, y, k, look, angle = 0) {
    if (k <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    if (angle) {
      ctx.translate(0, -24);
      ctx.rotate(angle);
      ctx.translate(0, 24);
    }
    ctx.strokeStyle = "#7a5539";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-9, -22); ctx.lineTo(-23, -31); ctx.moveTo(-18, -28); ctx.lineTo(-20, -35);
    ctx.moveTo(9, -22); ctx.lineTo(23, -29); ctx.moveTo(18, -26); ctx.lineTo(24, -24);
    ctx.stroke();
    snowball(0, -13, 15);
    snowball(0, -35, 10);
    ctx.fillStyle = "#17202a";
    disc(-3.4, -38, 1.5);
    disc(3.4, -38, 1.5);
    disc(0, -19, 1.4);
    disc(0, -12, 1.4);
    ctx.fillStyle = "#ee8a3a";
    ctx.beginPath();
    ctx.moveTo(-0.5, -36); ctx.lineTo(11, -33.5); ctx.lineTo(-0.5, -32);
    ctx.fill();
    if (look === "scarf") {
      ctx.fillStyle = "#c4484c";
      ctx.fillRect(-9, -28.5, 18, 4.5);
      ctx.fillRect(3.5, -26, 4.5, 11);
    } else {
      ctx.fillStyle = "#1c2734";
      ctx.fillRect(-11, -45, 22, 3);
      ctx.fillRect(-7, -57, 14, 13);
      ctx.fillStyle = "#c4484c";
      ctx.fillRect(-7, -48, 14, 3);
    }
    ctx.restore();
  }

  function drawPile(night) {
    const points = [];
    for (let i = 0; i < pile.length; i++) {
      const px = Math.min(i * STEP, bar.w);
      const bumps = pile[i] > 3 ? Math.sin(i * 1.3) * 0.7 + Math.sin(i * 0.53) * 0.9 : 0;
      points.push([bar.x + px, barTop(px) - pile[i] - bumps, barTop(px) + Math.min(2, pile[i])]);
    }
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][2]);
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    for (let i = points.length - 1; i >= 0; i--) ctx.lineTo(points[i][0], points[i][2]);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, bar.y - maxPile(), 0, bar.y + 6);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, night ? "#a3bac8" : "#d3e2ee");
    ctx.fillStyle = g;
    ctx.shadowColor = "rgba(0, 10, 20, .4)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  function drawSeat(night) {
    ctx.beginPath();
    ctx.moveTo(seat.x0, seat.y0 + 1);
    for (let i = 0; i < 48; i++) {
      const x = seat.x0 + (i / 47) * (seat.x1 - seat.x0);
      const bumps = Math.sin(i * 1.9) * 0.9 + Math.sin(i * 0.7) * 0.7;
      ctx.lineTo(x, seatY(x) - Math.max(0, seatSnow[i] + bumps) * clamp(Math.min(i, 47 - i) / 3, 0, 1));
    }
    ctx.lineTo(seat.x1, seat.y1 + 1);
    ctx.closePath();
    ctx.fillStyle = night ? "rgba(196, 214, 224, .84)" : "rgba(248, 252, 255, .86)";
    ctx.fill();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const night = isNight();
    ctx.fillStyle = night ? "rgba(232, 242, 255, .82)" : "rgba(255, 255, 255, .92)";
    ctx.beginPath();
    for (const f of flakes) {
      ctx.moveTo(f.x + f.r, f.y);
      ctx.arc(f.x, f.y, f.r, 0, TAU);
    }
    ctx.fill();

    if (seat) drawSeat(night);
    if (bar) {
      drawPile(night);
      for (const m of men) {
        if (!m.alive) continue;
        const p = manBase(m);
        const grown = clamp((time - m.born) / 0.5, 0.05, 1);
        snowman(p.x, p.y, manSize(m) * grown, m.look);
      }
    }
    for (const s of shots) {
      if (s.man) snowman(s.x, s.y + 24 * manSize(s.man), manSize(s.man), s.man.look, s.angle);
      else snowball(s.x, s.y, s.r);
    }
    if (held) {
      if (held.man) snowman(held.x, held.y + 24 * manSize(held.man), manSize(held.man), held.man.look);
      else snowball(held.x, held.y, held.r);
    }
    ctx.fillStyle = "#f2f8ff";
    for (const b of bits) {
      ctx.globalAlpha = 1 - b.t / b.life;
      disc(b.x, b.y, b.r);
    }
    ctx.strokeStyle = "#f2f8ff";
    ctx.lineCap = "round";
    for (const p of splats) {
      ctx.globalAlpha = 0.93 * (p.t < 2.4 ? 1 : Math.max(0, 1 - (p.t - 2.4) / 1.6));
      for (const b of p.blobs) disc(p.x + b.dx, p.y + b.dy, b.r);
      for (const d of p.drips) {
        ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(p.x + d.dx, p.y);
        ctx.lineTo(p.x + d.dx, p.y + d.max * (1 - Math.exp(-p.t * d.speed)));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ----- grabbing and throwing ----- */
  const local = (e) => {
    const r = root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  grab.addEventListener("pointerdown", (e) => {
    if (!enabled || !bar || held || e.button > 0) return;
    const p = local(e);
    const man = men.find((m) => {
      if (!m.alive) return false;
      const base = manBase(m), k = manSize(m);
      return Math.abs(p.x - base.x) < 22 * k && p.y > base.y - 62 * k;
    });
    if (man) {
      man.alive = false;
      man.back = 0;
      held = { man, x: p.x, y: p.y, r: 14 * manSize(man) };
    } else if (p.x > bar.x && p.x < bar.x + bar.w && p.y > surfaceY(p.x) - 34) {
      held = { man: null, x: p.x, y: p.y, r: 9 };
      scoop(p, p);
      burst(p.x, surfaceY(p.x), 8, 90);
    } else {
      return;
    }
    e.preventDefault();
    grab.setPointerCapture(e.pointerId);
    grab.classList.add("holding");
    trail = [{ t: e.timeStamp, ...p }];
    onGrab();
  });

  grab.addEventListener("pointermove", (e) => {
    if (!held) return;
    if (e.pointerType === "mouse" && !(e.buttons & 1)) return release(e); // button already up
    const p = local(e);
    scoop(held, p);
    held.x = p.x;
    held.y = p.y;
    trail.push({ t: e.timeStamp, ...p });
    while (trail.length > 2 && e.timeStamp - trail[0].t > 100) trail.shift();
  });

  function release(e) {
    if (!held) return;
    const p = local(e);
    const from = trail[0];
    const seconds = Math.max(24, e.timeStamp - from.t) / 1000;
    let vx = (p.x - from.x) / seconds, vy = (p.y - from.y) / seconds;
    const speed = Math.hypot(vx, vy);
    if (speed > 2400) {
      vx *= 2400 / speed;
      vy *= 2400 / speed;
    }
    shots.push({ man: held.man, x: p.x, y: p.y, vx, vy, r: held.r, angle: 0 });
    held = null;
    grab.classList.remove("holding");
  }
  grab.addEventListener("pointerup", release);
  grab.addEventListener("pointercancel", release);

  /* ----- loop ----- */
  function frame(now) {
    if (!enabled || !root.isConnected) {
      raf = 0;
      return;
    }
    const dt = clamp((now - last) / 1000, 0, 0.033);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function setEnabled(on) {
    enabled = on;
    canvas.hidden = !on;
    held = null;
    if (on && !raf) {
      last = performance.now();
      layout();
      raf = requestAnimationFrame(frame);
    }
    placeGrab();
  }

  return { resize, layout, setEnabled };
}
