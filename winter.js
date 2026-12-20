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
  const CAP_SELECTOR = ".mock-window, .card, .project, .step-card, .cta-band";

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

  /* ================= DOM: снег, вихрь, сугробы ================= */

  const snowCanvas = document.createElement("canvas");
  snowCanvas.className = "winter-canvas";
  snowCanvas.id = "winterCanvas";
  snowCanvas.setAttribute("aria-hidden", "true");

  const sweep = document.createElement("div");
  sweep.className = "winter-sweep";
  sweep.setAttribute("aria-hidden", "true");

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
    document.body.append(garland, snowCanvas, sweep, drifts);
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
      cap.style.display = "";
      cap.style.width = Math.max(70, r.width * 0.94).toFixed(1) + "px";
      cap.style.left = (r.left + sx + r.width * 0.03).toFixed(1) + "px";
      cap.style.top = (r.top + sy - 9).toFixed(1) + "px";
      cap.style.height = (r.width > 520 ? 16 : 14) + "px";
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
    });
  }

  /* ================= снег на canvas ================= */

  const ctx = snowCanvas.getContext("2d");
  let cw = 0;
  let ch = 0;
  let flakes = [];
  let snowRaf = 0;
  let snowRunning = false;
  let lastTs = 0;
  let burstUntil = 0;

  function makeFlake(anywhere, fromSide) {
    const depth = Math.random();
    return {
      x: fromSide ? -12 : Math.random() * cw,
      y: anywhere ? Math.random() * ch : -12 - Math.random() * 40,
      r: 0.9 + depth * 2.7,
      vy: 0.35 + depth * 1.3,
      vx: -0.35 + Math.random() * 0.7,
      sw: 0.5 + Math.random() * 1.1,
      ph: Math.random() * Math.PI * 2,
      a: 0.35 + Math.random() * 0.55,
      depth
    };
  }

  function initFlakes() {
    flakes = [];
    if (reduceMotion) return;
    const count = Math.round(Math.min(190, Math.max(55, cw / 8)));
    for (let i = 0; i < count; i += 1) flakes.push(makeFlake(true, false));
  }

  function resizeCanvas() {
    cw = window.innerWidth;
    ch = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    snowCanvas.width = Math.round(cw * dpr);
    snowCanvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initFlakes();
  }

  function drawSnow(ts) {
    if (!snowRunning) return;
    if (!lastTs) lastTs = ts;
    let dt = ts - lastTs;
    lastTs = ts;
    if (dt > 60) dt = 60;
    const k = dt / 16.667;
    const t = ts / 1000;
    const now = performance.now();
    const bursting = now < burstUntil;
    const wind = bursting ? 9.5 : 0.35;
    const speedK = bursting ? 2.3 : 1;

    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "#ffffff";

    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];
      f.y += f.vy * speedK * k;
      f.x += (f.vx + Math.sin(t * f.sw + f.ph) * 0.55) * k + wind * k * (0.4 + f.depth);

      if (f.y > ch + 16) {
        flakes[i] = makeFlake(false, bursting && Math.random() < 0.55);
        continue;
      }
      if (f.x > cw + 26) {
        flakes[i] = makeFlake(false, false);
        flakes[i].x = -12;
        flakes[i].y = Math.random() * ch * 0.85;
        continue;
      }
      if (f.x < -34) f.x = cw + 12;

      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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

  /* ================= снежный вихрь ================= */

  function playSweep() {
    if (reduceMotion || typeof sweep.animate !== "function") return;
    sweep.animate(
      [
        { transform: "translate3d(-115%, 0, 0)", opacity: 0 },
        { opacity: 0.82, offset: 0.22 },
        { opacity: 0.76, offset: 0.69 },
        { transform: "translate3d(115%, 0, 0)", opacity: 0 }
      ],
      { duration: 1550, easing: "cubic-bezier(.3,.1,.4,1)" }
    );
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

    burstUntil = now + 2000;
    playSweep();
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
