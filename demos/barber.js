const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const urlParams = new URLSearchParams(window.location.search);
const snapMode = urlParams.has("snap");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const themeBtn = document.getElementById("themeBtn");
const themeMeta = document.querySelector('meta[name="theme-color"]');
const THEME_KEY = "nellisaff-theme";
const themeColors = { dark: "#07100e", light: "#edf5f1" };

const applyTheme = (theme, persist) => {
  const isLight = theme === "light";
  document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");

  if (themeBtn) {
    themeBtn.setAttribute("aria-label", isLight ? "Включить тёмную тему" : "Включить светлую тему");
    themeBtn.setAttribute("title", isLight ? "Тёмная тема" : "Светлая тема");
  }

  if (themeMeta) {
    themeMeta.setAttribute("content", isLight ? themeColors.light : themeColors.dark);
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
    } catch (error) {}
  }
};

let currentTheme = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
applyTheme(currentTheme, false);

if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    currentTheme = currentTheme === "light" ? "dark" : "light";
    applyTheme(currentTheme, true);
  });
}

window.addEventListener("storage", (event) => {
  if (event.key !== THEME_KEY) return;
  currentTheme = event.newValue === "light" ? "light" : "dark";
  applyTheme(currentTheme, false);
});

const chat = document.getElementById("chat");
const composer = document.getElementById("composer");
const msgInput = document.getElementById("msgInput");
const resetBtn = document.getElementById("resetBtn");
const clockEl = document.getElementById("clock");
const pushEl = document.getElementById("push");
const pushText = document.getElementById("pushText");
const flowEl = document.getElementById("flow");
const flowStatus = document.getElementById("flowStatus");

const SERVICES = {
  cut: { label: "Стрижка", price: 1500, duration: 45 },
  beard: { label: "Моделирование бороды", price: 900, duration: 25 },
  combo: { label: "Стрижка + борода", price: 2200, duration: 70 }
};

const MASTERS = {
  alexey: { name: "Алексей", role: "топ-барбер", rating: "4.9" },
  murad: { name: "Мурад", role: "барбер", rating: "4.8" },
  timur: { name: "Тимур", role: "барбер", rating: "4.8" }
};

const SLOTS = ["16:00", "17:30", "19:00"];

const FLOW_STEPS = ["service", "master", "date", "done"];
const FLOW_STATUS = {
  service: "выберите услугу",
  master: "выберите мастера",
  date: "выберите время",
  confirm: "подтвердите запись",
  processing: "оформляем…",
  done: "запись создана"
};

const FREE_TEXT_REPLIES = {
  service: "Давайте по шагам: выберите услугу на кнопке ниже — так я точно ничего не перепутаю.",
  master: "Почти! Осталось выбрать мастера — нажмите на подходящую кнопку ниже.",
  date: "Выберите день на кнопке ниже — и покажу свободные окна.",
  time: "Выберите удобное время на кнопке ниже — запись займёт один клик.",
  confirm: "Осталось подтвердить запись — нажмите «Подтвердить запись» ниже или выберите другое время.",
  done: "Запись уже создана. Нажмите «Записаться ещё раз» — с радостью оформлю новый визит."
};

const state = {
  service: null,
  master: null,
  date: null,
  time: null,
  dates: [],
  stage: "service"
};

let busy = true;
let runId = 0;
let pushTimer = 0;

const formatPrice = (value) => new Intl.NumberFormat("ru-RU").format(value);
const timeNow = () =>
  new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(new Date());

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function buildDates() {
  const dayFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
  const weekdayFmt = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });
  const now = new Date();

  return [0, 1, 2].map((offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const day = dayFmt.format(date).replace(/\./g, "");
    let label = "Сегодня";

    if (offset === 1) {
      label = "Завтра";
    } else if (offset > 1) {
      label = capitalize(weekdayFmt.format(date).replace(/\./g, ""));
    }

    return { offset, label, day, full: `${label}, ${day}` };
  });
}

function scrollChat(smooth = true) {
  if (!chat) return;
  const top = Math.max(0, chat.scrollHeight - chat.clientHeight);
  if (smooth && !reduceMotion && !snapMode) {
    chat.scrollTo({ top, behavior: "smooth" });
  } else {
    chat.scrollTop = top;
  }
}

function setFlow(stage) {
  const index =
    stage === "confirm" || stage === "processing"
      ? 2
      : Math.max(0, FLOW_STEPS.indexOf(stage));

  if (flowEl) {
    flowEl.querySelectorAll("li").forEach((item, i) => {
      item.classList.toggle("done", i < index);
      item.classList.toggle("active", i === index);
    });
  }

  if (flowStatus) flowStatus.textContent = FLOW_STATUS[stage] || "";
}

function showPush(text, duration = 3800) {
  if (!pushEl) return;
  pushText.textContent = text;
  pushEl.classList.remove("show");
  void pushEl.offsetWidth;
  pushEl.classList.add("show");
  window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => pushEl.classList.remove("show"), duration);
}

function addDayPill() {
  const pill = document.createElement("div");
  pill.className = "day-pill";
  pill.textContent = "Сегодня";
  chat.appendChild(pill);
}

function addUserMessage(text) {
  const row = document.createElement("div");
  row.className = "row user";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const txt = document.createElement("span");
  txt.className = "txt";
  txt.textContent = text;

  const meta = document.createElement("span");
  meta.className = "meta";

  const time = document.createElement("span");
  time.textContent = timeNow();

  const ticks = document.createElement("span");
  ticks.className = "ticks";
  ticks.textContent = "✓✓";
  ticks.setAttribute("aria-hidden", "true");

  meta.append(time, ticks);
  bubble.append(txt, meta);
  row.appendChild(bubble);
  chat.appendChild(row);
  scrollChat();
}

function addTyping() {
  const row = document.createElement("div");
  row.className = "row bot typing-row";
  row.innerHTML =
    '<span class="msg-avatar" aria-hidden="true">B</span><div class="bubble typing-bubble"><span class="dots" role="status" aria-label="Бот печатает"><i></i><i></i><i></i></span></div>';
  chat.appendChild(row);
  scrollChat();
  return row;
}

async function botSay(text, { think = 550, speed = 16 } = {}) {
  const myRun = runId;
  const instant = reduceMotion || snapMode;
  const typing = addTyping();
  await sleep(instant ? Math.min(think, 200) : think);
  if (myRun !== runId) return null;
  typing.remove();

  const row = document.createElement("div");
  row.className = "row bot";

  const avatar = document.createElement("span");
  avatar.className = "msg-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "B";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const txt = document.createElement("span");
  txt.className = "txt";

  const meta = document.createElement("span");
  meta.className = "meta";

  const time = document.createElement("span");
  time.textContent = timeNow();
  meta.appendChild(time);
  bubble.append(txt, meta);
  row.append(avatar, bubble);
  chat.appendChild(row);
  scrollChat();

  if (instant) {
    txt.textContent = text;
    scrollChat(false);
    return row;
  }

  bubble.classList.add("is-typing");

  for (let i = 1; i <= text.length; i += 1) {
    if (myRun !== runId) return null;
    txt.textContent = text.slice(0, i);
    chat.scrollTop = chat.scrollHeight;
    const char = text[i - 1];
    await sleep(speed + (char === " " ? 8 : 0) + Math.random() * 8);
  }

  if (myRun !== runId) return null;
  bubble.classList.remove("is-typing");
  scrollChat();
  return row;
}

function addCardRow(build) {
  const row = document.createElement("div");
  row.className = "row bot";

  const avatar = document.createElement("span");
  avatar.className = "msg-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "B";

  const bubble = document.createElement("div");
  bubble.className = "bubble card-bubble";
  bubble.appendChild(build());

  row.append(avatar, bubble);
  chat.appendChild(row);
  scrollChat();
}

function addBookingCard() {
  addCardRow(() => {
    const card = document.createElement("div");
    card.className = "booking";

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = "Детали записи";

    const rows = document.createElement("dl");
    rows.className = "card-rows";

    [
      ["Услуга", state.service.label],
      ["Мастер", state.master.name],
      ["Дата", state.date.full],
      ["Время", state.time]
    ].forEach(([key, value]) => {
      const line = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = key;
      const dd = document.createElement("dd");
      dd.textContent = value;
      line.append(dt, dd);
      rows.appendChild(line);
    });

    const total = document.createElement("div");
    total.className = "card-total";
    const totalLabel = document.createElement("span");
    totalLabel.textContent = "К оплате";
    const totalValue = document.createElement("strong");
    totalValue.textContent = `${formatPrice(state.service.price)} ₽`;
    total.append(totalLabel, totalValue);
    card.append(title, rows, total);
    return card;
  });
}

function addSuccessCard() {
  const { service, master, date, time } = state;

  addCardRow(() => {
    const card = document.createElement("div");
    card.className = "success";
    card.innerHTML = `
      <span class="success-check" aria-hidden="true">
        <svg viewBox="0 0 28 28" fill="none" stroke="#7ff0d5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <circle class="ring" cx="14" cy="14" r="12"/>
          <path class="tick" d="m8.6 14.4 3.6 3.6 7.2-7.6"/>
        </svg>
      </span>
      <div class="success-body">
        <div class="success-title">Вы записаны!</div>
        <div class="success-sub"></div>
        <div class="success-meta"></div>
        <div class="success-note">Ждём вас по адресу: ул. Садовая, 14 — вход со двора. Напомним за 2 часа до визита.</div>
      </div>`;
    card.querySelector(".success-sub").textContent = `${date.full} · ${time}`;
    card.querySelector(".success-meta").textContent = `${master.name} · ${service.label} · ${formatPrice(service.price)} ₽`;
    return card;
  });
}

function addKeyboard(options, onPick) {
  const keyboard = document.createElement("div");
  keyboard.className = "keyboard";

  options.forEach((option, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "kb-btn" + (option.primary ? " primary" : "") + (option.hint ? "" : " solo");
    btn.style.setProperty("--i", String(index));

    const label = document.createElement("span");
    label.textContent = option.label;
    btn.appendChild(label);

    if (option.hint) {
      const hint = document.createElement("small");
      hint.textContent = option.hint;
      btn.appendChild(hint);
    }

    btn.addEventListener("click", () => {
      if (busy) return;
      busy = true;
      keyboard.classList.add("leaving");
      keyboard.querySelectorAll("button").forEach((button) => {
        button.disabled = true;
      });

      window.setTimeout(
        () => {
          keyboard.remove();
          onPick(option);
        },
        reduceMotion ? 0 : 160
      );
    });

    keyboard.appendChild(btn);
  });

  chat.appendChild(keyboard);
  scrollChat();
  return keyboard;
}

function renderKeyboard(stage, myRun = runId) {
  if (myRun !== runId) return;

  if (stage === "service") {
    addKeyboard(
      [
        { label: "Стрижка", hint: "1 500 ₽ · 45 мин", value: "cut" },
        { label: "Моделирование бороды", hint: "900 ₽ · 25 мин", value: "beard" },
        { label: "Стрижка + борода", hint: "2 200 ₽ · 70 мин", value: "combo" }
      ],
      (option) => pickService(option.value, myRun)
    );
  } else if (stage === "master") {
    addKeyboard(
      Object.entries(MASTERS).map(([id, master]) => ({
        label: master.name,
        hint: `${master.role} · ★ ${master.rating}`,
        value: id
      })),
      (option) => pickMaster(option.value, myRun)
    );
  } else if (stage === "date") {
    addKeyboard(
      state.dates.map((date) => ({ label: date.full, value: date.offset })),
      (option) => pickDate(option.value, myRun)
    );
  } else if (stage === "time") {
    addKeyboard(
      SLOTS.map((slot) => ({ label: slot, value: slot })),
      (option) => pickTime(option.value, myRun)
    );
  } else if (stage === "confirm") {
    addKeyboard(
      [
        { label: "Подтвердить запись", value: "confirm", primary: true },
        { label: "Выбрать другое время", value: "retry" }
      ],
      (option) => {
        if (option.value === "confirm") confirmBooking(myRun);
        else retryTime(myRun);
      }
    );
  } else if (stage === "done") {
    addKeyboard([{ label: "Записаться ещё раз", value: "again", primary: true }], () =>
      restartFlow(myRun)
    );
  }

  busy = false;
}

async function startFlow() {
  const myRun = runId;
  state.stage = "service";
  setFlow("service");
  await botSay(
    "Привет! Я — BarberBot. Помогу записаться в барбершоп за минуту. Выберите услугу:",
    { think: 850, speed: 14 }
  );
  if (myRun !== runId) return;
  renderKeyboard("service", myRun);
}

async function pickService(key, myRun) {
  if (myRun !== runId) return;
  const service = SERVICES[key];
  if (!service) return;

  state.service = service;
  state.master = null;
  state.date = null;
  state.time = null;
  addUserMessage(service.label);
  state.stage = "master";
  setFlow("master");
  await sleep(160);
  if (myRun !== runId) return;

  const intro =
    key === "combo"
      ? "Отличный выбор! Комбо «Стрижка + борода» — 2 200 ₽, 70 минут, выгода 200 ₽."
      : `Отличный выбор! ${service.label} — ${formatPrice(service.price)} ₽, ${service.duration} минут.`;

  await botSay(`${intro} К какому мастеру записать?`, { think: 620, speed: 15 });
  if (myRun !== runId) return;
  state.dates = buildDates();
  renderKeyboard("master", myRun);
}

async function pickMaster(id, myRun) {
  if (myRun !== runId) return;
  const master = MASTERS[id];
  if (!master) return;

  state.master = { id, ...master };
  state.date = null;
  state.time = null;
  addUserMessage(master.name);
  state.stage = "date";
  setFlow("date");
  await sleep(160);
  if (myRun !== runId) return;

  await botSay(`${master.name} свободен в ближайшие дни. Выберите удобный день:`, {
    think: 560,
    speed: 15
  });
  if (myRun !== runId) return;
  state.dates = buildDates();
  renderKeyboard("date", myRun);
}

async function pickDate(offset, myRun) {
  if (myRun !== runId) return;
  const date = state.dates.find((item) => item.offset === offset);
  if (!date) return;

  state.date = date;
  state.time = null;
  addUserMessage(date.full);
  state.stage = "time";
  setFlow("date");
  await sleep(160);
  if (myRun !== runId) return;

  await botSay(`${date.full} — свободные окна:`, { think: 520, speed: 17 });
  if (myRun !== runId) return;
  renderKeyboard("time", myRun);
}

async function pickTime(time, myRun) {
  if (myRun !== runId) return;
  if (!SLOTS.includes(time)) return;

  state.time = time;
  addUserMessage(time);
  state.stage = "confirm";
  setFlow("confirm");
  await sleep(160);
  if (myRun !== runId) return;

  await botSay("Отлично. Проверьте детали записи:", { think: 520, speed: 17 });
  if (myRun !== runId) return;
  addBookingCard();
  renderKeyboard("confirm", myRun);
}

async function retryTime(myRun) {
  if (myRun !== runId) return;
  addUserMessage("Выбрать другое время");
  state.time = null;
  state.stage = "time";
  setFlow("date");
  await sleep(160);
  if (myRun !== runId) return;

  await botSay("Без проблем! Вот свободные окна — выберите удобное:", {
    think: 500,
    speed: 16
  });
  if (myRun !== runId) return;
  renderKeyboard("time", myRun);
}

async function confirmBooking(myRun) {
  if (myRun !== runId) return;
  addUserMessage("Подтвердить запись");
  state.stage = "processing";
  setFlow("processing");
  await sleep(160);
  if (myRun !== runId) return;

  await botSay("Готово! Вы записаны ✂", { think: 900, speed: 24 });
  if (myRun !== runId) return;

  addSuccessCard();
  state.stage = "done";
  setFlow("done");
  showPush(`Запись подтверждена: ${state.date.label.toLowerCase()}, ${state.time} · ${state.master.name}`);
  await sleep(380);
  if (myRun !== runId) return;
  renderKeyboard("done", myRun);
}

async function restartFlow(myRun) {
  if (myRun !== runId) return;
  addUserMessage("Записаться ещё раз");
  state.service = null;
  state.master = null;
  state.date = null;
  state.time = null;
  state.stage = "service";
  setFlow("service");
  await sleep(160);
  if (myRun !== runId) return;

  await botSay("Супер! Начнём заново. Выберите услугу:", { think: 540, speed: 16 });
  if (myRun !== runId) return;
  renderKeyboard("service", myRun);
}

async function replyToFreeText(myRun) {
  if (myRun !== runId) return;
  const stage = state.stage;
  const activeKeyboard = chat.querySelector(".keyboard:not(.leaving)");
  if (activeKeyboard) activeKeyboard.remove();

  await sleep(120);
  if (myRun !== runId) return;

  await botSay(FREE_TEXT_REPLIES[stage] || FREE_TEXT_REPLIES.service, {
    think: 480,
    speed: 14
  });
  if (myRun !== runId) return;
  renderKeyboard(stage, myRun);
}

function updateClock() {
  if (clockEl) clockEl.textContent = timeNow();
}

function resetChat() {
  runId += 1;
  busy = true;
  window.clearTimeout(pushTimer);
  if (pushEl) pushEl.classList.remove("show");
  chat.innerHTML = "";

  state.service = null;
  state.master = null;
  state.date = null;
  state.time = null;
  state.dates = [];
  state.stage = "service";

  setFlow("service");
  addDayPill();
  updateClock();
  startFlow();
}

if (composer && msgInput) {
  composer.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = msgInput.value.trim();
    if (!text || busy) return;
    msgInput.value = "";
    busy = true;
    addUserMessage(text);
    replyToFreeText(runId);
  });
}

if (resetBtn) resetBtn.addEventListener("click", resetChat);

window.setInterval(updateClock, 15000);
resetChat();
