/* ============================================================
   ЗИМНЕЕ ОФОРМЛЕНИЕ · гирлянда, верёвочка, снег, сугробы, звон
   Работает без внешних файлов: снег — canvas, звук — Web Audio.
   ============================================================ */
(function () {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STORAGE_KEY = "nellisaff-winter";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const winterBtn = document.getElementById("winterBtn");

  const bulbColors = ["#ffd166", "#ff6a4d", "#7ff0d5", "#ffb057", "#9bd0ff", "#ff9ad5"];
  /* сугробы — только на карточках, которые не повёрнуты и не перекрываются
     плавающими окнами; повёрнутое .mock-window не берём: горизонтальная
     «шапка» на наклонённом окне ложилась на уведомление */
  const CAP_SELECTOR = ".card, .project, .step-card, .cta-band";
  /* панели, под которыми снег гасится: сквозь полупрозрачный фон частицы
     не просвечивают, поэтому текст и уведомления остаются чистыми */
  const MASK_SELECTOR = ".card, .project, .step-card, .cta-band, .mock-window, .float-card, .marquee-clip";

  let winterOn = false;
  let hintSeen = false;

  /* ================= DOM: гирлянда ================= */

  const garland = document.createElement("div");
  garland.className = "winter-garland";
  garland.id = "winterGarland";

  const garlandSvg = document.createElementNS(SVG_NS, "svg");
  garlandSvg.setAttribute("class", "winter-garland-svg");
  garlandSvg.setAttribute("aria-hidden", "true");
  garland.appendChild(garlandSvg);

  const cord = document.createElement("button");
  cord.type = "button";
  cord.id = "winterCord";
  cord.className = "winter-cord";
  cord.setAttribute(
    "aria-label",
    "Дёрнуть за верёвочку — пойдёт снег и зазвенят колокольчики"
  );
  cord.title = "Дёрни за верёвочку";
  cord.innerHTML =
    '<span class="cord-rope"></span><span class="cord-knot"></span><span class="cord-tassel"></span>';
  garland.appendChild(cord);

  const hint = document.createElement("span");
  hint.className = "winter-hint";
  hint.textContent = "дёрни за верёвочку";
  hint.setAttribute("aria-hidden", "true");
  garland.appendChild(hint);

  /* ================= DOM: снег и сугробы ================= */

  const snowCanvas = document.createElement("canvas");
  snowCanvas.className = "winter-canvas";
  snowCanvas.id = "winterCanvas";
  snowCanvas.setAttribute("aria-hidden", "true");

  const drifts = document.createElement("div");
  drifts.className = "winter-drifts";
  drifts.id = "winterDrifts";
  drifts.setAttribute("aria-hidden", "true");

  let stageReady = false;
  let caps = [];
  let cordPos = { x: 0, y: 0 };

  function buildStage() {
    if (stageReady) return;
    stageReady = true;
    /* Снег живёт в подложке .backdrop (z-index:-1): он всегда позади карточек,
       окон и уведомления и физически не может их перекрыть. */
    const backdrop = document.querySelector(".backdrop");
    if (backdrop) backdrop.appendChild(snowCanvas);
    else document.body.insertBefore(snowCanvas, document.body.firstChild);
    document.body.append(garland, drifts);
    buildSprites();
    buildCaps();
    layoutGarland();
    resizeCanvas();
  }

  /* ================= гирлянда и верёвочка ================= */

  function pickCordX(w) {
    const tools = document.querySelector(".header-tools");
    const logo = document.querySelector(".logo");
    const navEl = document.getElementById("nav");
    if (!tools || !logo) return w * 0.5;
    const toolsRect = tools.getBoundingClientRect();
    const logoRect = logo.getBoundingClientRect();
    const navVisible =
      navEl && w > 760 && getComputedStyle(navEl).visibility !== "hidden" && navEl.getBoundingClientRect().width > 0;
    if (navVisible) {
      const navRect = navEl.getBoundingClientRect();
      const gap = toolsRect.left - navRect.right;
      if (gap >= 58) return (navRect.right + toolsRect.left) / 2;
    }
    const gap2 = toolsRect.left - logoRect.right;
    if (gap2 >= 50) return (logoRect.right + toolsRect.left) / 2;
    return w * 0.5;
  }

  function layoutGarland() {
    const w = window.innerWidth;
    const compact = w < 640;
    const H = compact ? 70 : 86;
    const swags = w < 1000 ? 2 : 3;
    const y0 = 5;
    const dy = compact ? 26 : 36;

    garland.style.height = H + "px";
    garlandSvg.setAttribute("width", String(w));
    garlandSvg.setAttribute("height", String(H));
    garlandSvg.setAttribute("viewBox", `0 0 ${w} ${H}`);
    while (garlandSvg.firstChild) garlandSvg.removeChild(garlandSvg.firstChild);

    const xStart = -18;
    const xEnd = w + 18;
    const sw = (xEnd - xStart) / swags;
    let d = `M ${xStart} ${y0}`;
    for (let i = 0; i < swags; i += 1) {
      const ax = xStart + sw * i;
      const bx = xStart + sw * (i + 1);
      const cy = y0 + dy * 2 + (i % 2 ? -4 : 4);
      const by = y0 + (i < swags - 1 ? 0 : 2);
      d += ` Q ${((ax + bx) / 2).toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
    }

    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", "winter-rope");
    garlandSvg.appendChild(path);

    const hit = document.createElementNS(SVG_NS, "path");
    hit.setAttribute("d", d);
    hit.setAttribute("class", "winter-rope-hit");
    garlandSvg.appendChild(hit);

    const total = path.getTotalLength();
    const step = compact ? 58 : 74;
    const count = Math.max(8, Math.round(total / step));

    for (let i = 1; i <= count; i += 1) {
      const p = path.getPointAtLength((total * i) / (count + 1));
      const color = bulbColors[(i - 1) % bulbColors.length];
      const g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("class", "winter-bulb");
      g.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      g.style.color = color;
      g.style.setProperty("--delay", (((i * 0.23) % 2.4).toFixed(2)) + "s");

      const wire = document.createElementNS(SVG_NS, "line");
      wire.setAttribute("x1", "0");
      wire.setAttribute("y1", "0");
      wire.setAttribute("x2", "0");
      wire.setAttribute("y2", "7");
      wire.setAttribute("class", "winter-bulb-wire");

      const cap = document.createElementNS(SVG_NS, "rect");
      cap.setAttribute("x", "-3.4");
      cap.setAttribute("y", "5.2");
      cap.setAttribute("width", "6.8");
      cap.setAttribute("height", "4");
      cap.setAttribute("rx", "1.6");
      cap.setAttribute("fill", "#3a2a1c");

      const glass = document.createElementNS(SVG_NS, "ellipse");
      glass.setAttribute("cx", "0");
      glass.setAttribute("cy", compact ? "14" : "15");
      glass.setAttribute("rx", compact ? "5.4" : "6.2");
      glass.setAttribute("ry", compact ? "7.4" : "8.4");
      glass.setAttribute("fill", color);
      glass.setAttribute("class", "winter-bulb-glass");

      g.append(wire, cap, glass);
      garlandSvg.appendChild(g);
    }

    /* верёвочка свисает в свободном месте шапки, не перекрывая кнопки */
    const targetX = pickCordX(w);
    let best = { dx: Infinity, x: 0, y: 0 };
    for (let i = 0; i <= 80; i += 1) {
      const pt = path.getPointAtLength((total * i) / 80);
      const dx = Math.abs(pt.x - targetX);
      if (dx < best.dx) best = { dx, x: pt.x, y: pt.y };
    }
    cordPos = { x: best.x, y: best.y };
    cord.style.left = (best.x - 27).toFixed(1) + "px";
    cord.style.top = (best.y - 2).toFixed(1) + "px";
    const centerHint = best.x < 230;
    hint.style.setProperty("--hx", centerHint ? "-50%" : "-100%");
    hint.style.left = (centerHint ? best.x : best.x - 14).toFixed(1) + "px";
    hint.style.top = (best.y + 104).toFixed(1) + "px";
  }

  /* ================= сугробы на окнах ================= */

  function buildCaps() {
    drifts.innerHTML = "";
    caps = [];
    document.querySelectorAll(CAP_SELECTOR).forEach((el) => {
      const cap = document.createElement("span");
      cap.className = "snow-cap";
      drifts.appendChild(cap);
      caps.push({ el, cap });
    });
    positionCaps();
  }

  function positionCaps() {
    if (!caps.length) return;
    const sx = window.scrollX || 0;
    const sy = window.scrollY || 0;
    caps.forEach(({ el, cap }) => {
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 40) {
        cap.style.display = "none";
        return;
      }
      const h = r.width > 520 ? 15 : 12;
      cap.style.display = "";
      cap.style.width = Math.max(60, r.width * 0.9).toFixed(1) + "px";
      cap.style.left = (r.left + sx + r.width * 0.05).toFixed(1) + "px";
      cap.style.top = (r.top + sy - h + 4).toFixed(1) + "px";
      cap.style.height = h + "px";
    });
  }

  function growCaps() {
    positionCaps();
    caps.forEach(({ cap }, i) => {
      const delay = Math.min(i * 26, 280);
      cap.style.transitionDelay = delay + "ms";
      const wasGrown = cap.classList.contains("grown");
      cap.classList.add("grown");
      cap.classList.remove("wobble");
      if (!reduceMotion) {
        void cap.offsetWidth;
        cap.classList.add("wobble");
        window.setTimeout(() => cap.classList.remove("wobble"), 700);
      }
      if (wasGrown) {
        /* лёгкий повторный «пух» при следующих дёрганьях */
      }
    });
    window.setTimeout(() => {
      caps.forEach(({ cap }) => {
        cap.style.transitionDelay = "";
      });
    }, 950);
  }

  let capRaf = 0;
  function scheduleCaps() {
    if (capRaf) return;
    capRaf = requestAnimationFrame(() => {
      capRaf = 0;
      positionCaps();
      if (snowRunning) refreshMasks();
    });
  }

  /* ================= снег: физика частиц на canvas ================= */

  const ctx = snowCanvas.getContext("2d");
  let cw = 0;
  let ch = 0;
  let dpr = 1;
  let flakes = [];
  let snowRaf = 0;
  let snowRunning = false;
  let lastTs = 0;

  const MAX_FLAKES = 260;
  const GRAVITY = 520; /* px/s² */

  let sprites = null;
  let spriteTheme = "";

  /* порывы воздуха от дёрганья верёвочки: бегущая волна + затухающий ветер */
  const gusts = [];
  let gustWindT0 = -10;

  /* курсор — локальный вихрь воздуха рядом с указателем */
  const pointer = { x: -9999, y: -9999, active: 0 };

  /* прокрутка — вертикальная «инерция воздуха» для ощущения глубины */
  let prevScrollY = 0;
  let scrollVel = 0;

  /* прямоугольники панелей в координатах окна: снег внутри них стирается */
  let masks = [];
  let masksAt = 0;

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }

  function refreshMasks() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const list = [];
    document.querySelectorAll(MASK_SELECTOR).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      if (parseFloat(cs.opacity) < 0.06) return;
      list.push({
        x: r.left,
        y: r.top,
        w: r.width,
        h: r.height,
        rad: Math.min(parseFloat(cs.borderTopLeftRadius) || 0, 40)
      });
    });
    masks = list;
    masksAt = performance.now();
  }

  function clearMasks() {
    for (let i = 0; i < masks.length; i += 1) {
      const m = masks[i];
      const x = m.x - 0.5;
      const y = m.y - 0.5;
      const w = m.w + 1;
      const h = m.h + 1;
      if (typeof ctx.roundRect === "function" && m.rad > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, m.rad);
        ctx.clip();
        ctx.clearRect(x, y, w, h);
        ctx.restore();
      } else {
        ctx.clearRect(x, y, w, h);
      }
    }
  }

  function makeSprite(size, paint) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    paint(c.getContext("2d"), size);
    return c;
  }

  function buildSprites() {
    const light = root.getAttribute("data-theme") === "light";
    const theme = light ? "light" : "dark";
    if (sprites && spriteTheme === theme) return;
    spriteTheme = theme;

    /* мягкая снежинка: яркое ядро и тающий ореол */
    const soft = makeSprite(64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (light) {
        gr.addColorStop(0, "rgba(255,255,255,1)");
        gr.addColorStop(0.28, "rgba(255,255,255,0.95)");
        gr.addColorStop(0.54, "rgba(150,186,232,0.55)");
        gr.addColorStop(0.8, "rgba(120,160,215,0.15)");
        gr.addColorStop(1, "rgba(120,160,215,0)");
      } else {
        gr.addColorStop(0, "rgba(255,255,255,1)");
        gr.addColorStop(0.28, "rgba(246,251,255,0.95)");
        gr.addColorStop(0.55, "rgba(212,232,255,0.4)");
        gr.addColorStop(0.82, "rgba(192,218,255,0.1)");
        gr.addColorStop(1, "rgba(192,218,255,0)");
      }
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });

    /* ближняя «боке»-снежинка: расфокусированный круг с мягким ободком */
    const bokehCol = light ? "108,148,206" : "224,239,255";
    const bokeh = makeSprite(96, (g) => {
      const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      gr.addColorStop(0, `rgba(${bokehCol},0.05)`);
      gr.addColorStop(0.5, `rgba(${bokehCol},0.12)`);
      gr.addColorStop(0.78, `rgba(${bokehCol},0.28)`);
      gr.addColorStop(0.9, `rgba(${bokehCol},0.15)`);
      gr.addColorStop(1, `rgba(${bokehCol},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 96, 96);
    });

    /* кристаллики: шестилучевые звёздочки с лёгким свечением */
    const crystals = [];
    for (let v = 0; v < 4; v += 1) {
      crystals.push(
        makeSprite(96, (g) => {
          g.translate(48, 48);
          g.lineCap = "round";
          g.lineJoin = "round";
          g.strokeStyle = "rgba(255,255,255,0.95)";
          g.shadowColor = light ? "rgba(84,126,190,0.85)" : "rgba(188,220,255,0.95)";
          g.shadowBlur = 7;
          const R = 29;
          const branches =
            v === 3
              ? [
                  [0.5, 0.3],
                  [0.78, 0.22]
                ]
              : v === 2
                ? [[0.62, 0.32]]
                : [
                    [0.55, 0.26],
                    [0.82, 0.16]
                  ];
          for (let a = 0; a < 6; a += 1) {
            g.save();
            g.rotate((Math.PI * 2 * a) / 6 + (v % 2 ? 0.26 : 0));
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(0, -R);
            g.stroke();
            g.lineWidth = 2.3;
            branches.forEach(([p, len]) => {
              const y = -R * p;
              const dx = R * len;
              g.beginPath();
              g.moveTo(0, y);
              g.lineTo(dx, y + dx * 0.72);
              g.moveTo(0, y);
              g.lineTo(-dx, y + dx * 0.72);
              g.stroke();
            });
            g.restore();
          }
          g.beginPath();
          g.arc(0, 0, 3.2, 0, Math.PI * 2);
          g.fillStyle = "rgba(255,255,255,0.98)";
          g.fill();
        })
      );
    }

    sprites = { soft, bokeh, crystals };
  }

  function shapeFlake(f) {
    const z = f.z;
    const bokeh = z > 0.7 && Math.random() < 0.2;
    const crystal = !bokeh && z > 0.28 && Math.random() < 0.26;
    f.kind = bokeh ? 2 : crystal ? 1 : 0;
    f.variant = (Math.random() * 4) | 0;
    if (bokeh) f.r = rnd(4.2, 8.2);
    else if (crystal) f.r = rnd(1.7, 2.2 + z * 2.2);
    else f.r = rnd(0.65, 0.9 + Math.pow(z, 1.5) * 3.1);
    f.vyT = 18 + 62 * z; /* скорость витания: крупные ближние падают быстрее */
    f.k = GRAVITY / f.vyT; /* коэффициент сопротивления воздуха */
    f.rot = Math.random() * Math.PI * 2;
    f.spin = rnd(-1.5, 1.5) * (crystal ? 1 : 0.35);
    f.phase = Math.random() * Math.PI * 2;
    f.flutterW = rnd(0.9, 2.1) / (0.55 + z * 0.8);
    f.flutterA = 16 + 30 * (1 - z * 0.55);
    f.a = bokeh ? rnd(0.24, 0.32 + 0.22 * z) : rnd(0.55, 0.78 + 0.22 * z);
    f.shimmerW = rnd(0.5, 1.6);
    return f;
  }

  function spawnFlake(f, mode) {
    const fl = f || {};
    if (!fl.z) {
      fl.z = Math.pow(Math.random(), 1.7);
      shapeFlake(fl);
    }
    fl.temp = false;
    fl.x = rnd(-20, cw + 20);
    fl.y = mode === "fill" ? rnd(-10, ch) : rnd(-90, -10);
    fl.vx = rnd(-10, 10);
    fl.vy = fl.vyT * rnd(0.7, 1.05);
    return fl;
  }

  function initFlakes() {
    flakes = [];
    if (reduceMotion || !cw || !ch) return;
    const count = Math.max(50, Math.min(230, Math.round((cw * ch) / 6800)));
    for (let i = 0; i < count; i += 1) flakes.push(spawnFlake(null, "fill"));
    flakes.sort((a, b) => a.z - b.z);
  }

  function resizeCanvas() {
    cw = window.innerWidth;
    ch = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    snowCanvas.width = Math.max(1, Math.round(cw * dpr));
    snowCanvas.height = Math.max(1, Math.round(ch * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    prevScrollY = window.scrollY || 0;
    masksAt = 0;
    initFlakes();
  }

  /* частицы, сорванные рывком: стартуют у верёвочки и с гирлянды,
     дальше живут по общим законам (гравитация, сопротивление, ветер) */
  function spawnBurst(cx, cy) {
    if (reduceMotion || !flakes.length) return;
    const room = MAX_FLAKES - flakes.length;
    if (room <= 0) return;
    const total = Math.min(room, Math.round(Math.min(30, Math.max(14, cw / 48))));
    const added = [];
    for (let i = 0; i < total; i += 1) {
      const f = {};
      f.z = Math.pow(Math.random(), 1.4) * 0.82;
      shapeFlake(f);
      f.temp = true;
      if (i < total * 0.5) {
        f.x = cx + rnd(-24, 24);
        f.y = cy + rnd(-8, 16);
      } else {
        f.x = rnd(0, cw);
        f.y = rnd(14, 76);
      }
      f.vx = rnd(-230, 230) * (1.15 - f.z * 0.55);
      f.vy = rnd(-60, 120);
      added.push(f);
    }
    for (let i = 0; i < added.length; i += 1) flakes.push(added[i]);
    flakes.sort((a, b) => a.z - b.z);
  }

  function drawSnow(ts) {
    if (!snowRunning) return;
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    const t = ts / 1000;
    const lightTheme = spriteTheme === "light";

    /* ветер: ровный поток + медленные порывы + затухающий порыв после рывка */
    const gustAge = t - gustWindT0;
    const gustAdd = gustAge >= 0 && gustAge < 2.6 ? 120 * Math.exp(-gustAge * 2.1) : 0;
    const windBase = 15 + 11 * Math.sin(t * 0.21) + 6 * Math.sin(t * 0.57 + 1.7) + gustAdd;

    /* прокрутка слегка «дышит» воздухом, давая глубину слоёв */
    const sy = window.scrollY || 0;
    const rawV = Math.max(-1500, Math.min(1500, (sy - prevScrollY) / dt));
    prevScrollY = sy;
    scrollVel += (rawV - scrollVel) * Math.min(1, dt * 5);
    if (pointer.active > 0) pointer.active = Math.max(0, pointer.active - dt * 2.4);

    /* отработавшие волны убираем */
    for (let g = gusts.length - 1; g >= 0; g -= 1) {
      if (t - gusts[g].t0 > 1.9) gusts.splice(g, 1);
    }

    const nowMs = performance.now();
    if (!masksAt || nowMs - masksAt > 280) refreshMasks();

    ctx.clearRect(0, 0, cw, ch);

    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];

      /* поле воздуха в точке частицы: вихри + колыхание снежинки */
      const tx = Math.sin(f.y * 0.006 + t * 0.8) * Math.cos(f.x * 0.005 - t * 0.45) * 24;
      const ty = Math.cos(f.x * 0.0065 + t * 0.65) * 11;
      const flutterX = Math.sin(t * f.flutterW + f.phase) * f.flutterA;
      const flutterY = Math.cos(t * f.flutterW * 0.83 + f.phase) * f.flutterA * 0.16;
      let airX = windBase + tx + flutterX;
      let airY = ty + flutterY - scrollVel * (0.05 + 0.11 * f.z);

      /* порыв от верёвочки: бегущий фронт воздуха с завихрением */
      for (let gi = 0; gi < gusts.length; gi += 1) {
        const gu = gusts[gi];
        const age = t - gu.t0;
        const R = age * 760;
        const dx = f.x - gu.x;
        const dy = f.y - gu.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const off = Math.abs(dist - R);
        if (off < 190) {
          let k = 1 - off / 190;
          k = k * k * (3 - 2 * k);
          const env = 1 - age / 1.9;
          const nx = dx / dist;
          const ny = dy / dist;
          const sp = 430 * env * k * gu.power;
          airX += nx * sp - ny * sp * 0.55;
          airY += ny * sp + nx * sp * 0.55 - 110 * env * k;
        }
      }

      /* курсор — лёгкий вихрь рядом с указателем */
      if (pointer.active > 0) {
        const pdx = f.x - pointer.x;
        const pdy = f.y - pointer.y;
        const pd2 = pdx * pdx + pdy * pdy;
        if (pd2 < 44100 && pd2 > 1) {
          const pd = Math.sqrt(pd2);
          const pk = 1 - pd / 210;
          const strength = pk * pk * pointer.active;
          const nx = pdx / pd;
          const ny = pdy / pd;
          airX += (nx * 520 - ny * 240) * strength;
          airY += (ny * 520 + nx * 240) * strength;
        }
      }

      /* сопротивление воздуха: k = g / v_витания, поэтому мелкие далёкие
         снежинки послушно идут по ветру, а крупные ближние инерционны */
      const dragK = 1 - Math.exp(-f.k * dt);
      f.vx += (airX - f.vx) * dragK;
      f.vy += (f.vyT + airY - f.vy) * dragK;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.spin * dt;

      const m = 18 + f.r * 3;
      if (f.y > ch + m) {
        if (f.temp) {
          flakes.splice(i, 1);
          i -= 1;
          continue;
        }
        spawnFlake(f, "top");
        continue;
      }
      if (f.x > cw + m) {
        f.x = -m;
        f.y = rnd(-10, ch * 0.9);
      } else if (f.x < -m) {
        f.x = cw + m;
        f.y = rnd(-10, ch * 0.9);
      }

      /* ---------- отрисовка ---------- */
      const speed = Math.sqrt(f.vx * f.vx + f.vy * f.vy);
      const tw = 0.84 + 0.16 * Math.sin(t * f.shimmerW + f.phase);
      const alpha = Math.min(1, f.a * tw * (lightTheme ? 0.95 : 1));
      if (alpha < 0.015) continue;

      if (f.kind === 2) {
        const s = f.r * 3.4;
        ctx.globalAlpha = alpha * 0.62;
        ctx.drawImage(sprites.bokeh, f.x - s / 2, f.y - s / 2, s, s);
      } else if (f.kind === 1) {
        const s = f.r * 5.1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(sprites.crystals[f.variant], -s / 2, -s / 2, s, s);
        ctx.restore();
      } else {
        const s = f.r * 4.6;
        if (speed > 150) {
          /* смаз при быстром полёте: короткий шлейф по вектору скорости */
          const tail = Math.min(0.05, 36 / speed);
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = "rgba(236,246,255,0.9)";
          ctx.lineWidth = Math.max(1, f.r * 1.1);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(f.x - f.vx * tail, f.y - f.vy * tail);
          ctx.lineTo(f.x, f.y);
          ctx.stroke();
        }
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites.soft, f.x - s / 2, f.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
    /* снег не просвечивает сквозь полупрозрачные панели: стираем его внутри них */
    clearMasks();
    snowRaf = requestAnimationFrame(drawSnow);
  }

  function startSnow() {
    if (reduceMotion) {
      ctx.clearRect(0, 0, cw, ch);
      return;
    }
    if (snowRunning) return;
    snowRunning = true;
    lastTs = 0;
    snowRaf = requestAnimationFrame(drawSnow);
  }

  function stopSnow() {
    snowRunning = false;
    cancelAnimationFrame(snowRaf);
    ctx.clearRect(0, 0, cw, ch);
  }

  /* ================= порыв от верёвочки ================= */

  function triggerGust() {
    const t = performance.now() / 1000;
    gustWindT0 = t;
    gusts.push({ x: cordPos.x, y: cordPos.y + 18, t0: t, power: 1 });
    if (gusts.length > 4) gusts.shift();
    spawnBurst(cordPos.x, cordPos.y + 26);
  }

  /* ================= звук: колокольчики и побрякушки ================= */

  let audioCtx = null;

  function getAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function bell(ctx2, master, freq, at, dur, gain) {
    const g = ctx2.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(master);

    const o = ctx2.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, at);
    o.connect(g);
    o.start(at);
    o.stop(at + dur + 0.05);

    const g2 = ctx2.createGain();
    g2.gain.setValueAtTime(0.0001, at);
    g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.32), at + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.55);
    g2.connect(master);

    const o2 = ctx2.createOscillator();
    o2.type = "sine";
    o2.frequency.setValueAtTime(freq * 2.76, at);
    o2.connect(g2);
    o2.start(at);
    o2.stop(at + dur * 0.6 + 0.05);
  }

  function playJingle() {
    const ctx2 = getAudio();
    if (!ctx2) return;
    try {
      const now = ctx2.currentTime + 0.03;
      const master = ctx2.createGain();
      master.gain.value = 0.9;
      master.connect(ctx2.destination);

      /* мотив «Jingle Bells» нарядными колокольчиками */
      const notes = [
        1318.51, 1567.98, 1760.0, 1318.51, 1318.51, 1567.98, 1760.0, 2093.0, 1760.0, 1567.98,
        1318.51
      ];
      const step = 0.115;
      notes.forEach((f, i) => bell(ctx2, master, f, now + i * step, 0.85, 0.12));

      /* мелкие побрякушки-искры */
      for (let i = 0; i < 26; i += 1) {
        const at = now + 0.04 + Math.random() * 1.85;
        bell(ctx2, master, 2300 + Math.random() * 2600, at, 0.2 + Math.random() * 0.3, 0.03 + Math.random() * 0.035);
      }

      /* шорох бубенцов / побрякушек */
      const len = Math.floor(ctx2.sampleRate * 2.15);
      const buf = ctx2.createBuffer(1, len, ctx2.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / 900));
      }
      const src = ctx2.createBufferSource();
      src.buffer = buf;

      const hp = ctx2.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 5200;

      const peak = ctx2.createBiquadFilter();
      peak.type = "peaking";
      peak.frequency.value = 8800;
      peak.gain.value = 6;

      const ng = ctx2.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      for (let i = 0; i < 14; i += 1) {
        const tt = now + i * 0.145;
        ng.gain.exponentialRampToValueAtTime(0.028 + (i % 2) * 0.02, tt + 0.03);
        ng.gain.exponentialRampToValueAtTime(0.004, tt + 0.12);
      }
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 2.05);

      src.connect(hp);
      hp.connect(peak);
      peak.connect(ng);
      ng.connect(master);
      src.start(now);
      src.stop(now + 2.18);
    } catch (e) {}
  }

  function playToggleChime() {
    const ctx2 = getAudio();
    if (!ctx2) return;
    try {
      const now = ctx2.currentTime + 0.02;
      const master = ctx2.createGain();
      master.gain.value = 0.8;
      master.connect(ctx2.destination);
      bell(ctx2, master, 1567.98, now, 0.6, 0.09);
      bell(ctx2, master, 2093.0, now + 0.09, 0.7, 0.09);
    } catch (e) {}
  }

  /* ================= дёрганье верёвочки ================= */

  let lastPull = 0;

  function pullRope() {
    if (!winterOn) return;
    const now = performance.now();
    if (now - lastPull < 500) return;
    lastPull = now;

    playJingle();

    garland.classList.remove("tug");
    void garland.offsetWidth;
    garland.classList.add("tug");
    cord.classList.remove("tug");
    void cord.offsetWidth;
    cord.classList.add("tug");

    hint.classList.add("hidden");
    hintSeen = true;

    triggerGust();
    growCaps();
  }

  garland.addEventListener("click", (event) => {
    const t = event.target;
    if (!t || !t.closest) return;
    if (
      t.closest(".winter-cord") ||
      t.classList.contains("winter-rope-hit") ||
      t.classList.contains("winter-rope") ||
      t.closest(".winter-garland-svg")
    ) {
      pullRope();
    }
  });

  /* ================= включение / выключение зимы ================= */

  function setWinter(on, persist) {
    winterOn = on;
    if (on) root.setAttribute("data-winter", "on");
    else root.removeAttribute("data-winter");

    if (winterBtn) {
      winterBtn.setAttribute("aria-pressed", on ? "true" : "false");
      winterBtn.setAttribute(
        "aria-label",
        on ? "Выключить зимнее оформление" : "Включить зимнее оформление"
      );
      winterBtn.title = on ? "Убрать зиму" : "Зимнее оформление";
    }

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
      } catch (e) {}
    }

    if (!stageReady) return;

    if (on) {
      if (!hintSeen) hint.classList.remove("hidden");
      resizeCanvas();
      layoutGarland();
      buildCaps();
      startSnow();
      scheduleCaps();
      window.setTimeout(scheduleCaps, 400);
    } else {
      stopSnow();
      if (hint) hint.style.display = "none";
    }
    if (on && hint) hint.style.display = "";
  }

  if (winterBtn) {
    winterBtn.addEventListener("click", () => {
      const next = !root.hasAttribute("data-winter");
      setWinter(next, true);
      if (next) playToggleChime();
    });
  }

  /* ================= реакции на прокрутку и размер ================= */

  window.addEventListener("scroll", scheduleCaps, { passive: true });
  window.addEventListener("load", scheduleCaps);

  window.addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = 1;
      if (snowRunning && performance.now() - masksAt > 90) refreshMasks();
    },
    { passive: true }
  );

  /* смена темы → перерисовываем спрайты снежинок под новый фон */
  if (typeof MutationObserver === "function") {
    new MutationObserver(() => buildSprites()).observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
  }

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    scheduleCaps();
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layoutGarland();
      resizeCanvas();
      positionCaps();
    }, 120);
  });

  document.addEventListener("transitionend", (event) => {
    const t = event.target;
    if (t && t.matches && t.matches(CAP_SELECTOR)) scheduleCaps();
    if (snowRunning) refreshMasks();
  });

  document.addEventListener("transitionrun", () => {
    if (snowRunning) refreshMasks();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(snowRaf);
      snowRunning = false;
    } else if (winterOn && !reduceMotion) {
      snowRunning = false;
      startSnow();
    }
  });

  /* периодическая синхронизация сугробов (шрифты, поздние сдвиги) */
  window.setInterval(() => {
    if (winterOn) positionCaps();
  }, 1200);

  /* ================= старт ================= */

  winterOn = root.getAttribute("data-winter") === "on";
  buildStage();
  setWinter(winterOn, false);
})();
