document.documentElement.classList.add("js");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const themeBtn = document.getElementById("themeBtn");
const themeMeta = document.querySelector('meta[name="theme-color"]');
const THEME_KEY = "nellisaff-theme";
const themeColors = { dark: "#130b07", light: "#f6ede1" };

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

const nav = document.getElementById("nav");
const menuBtn = document.getElementById("menuBtn");

if (menuBtn && nav) {
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    menuBtn.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  };

  menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenu(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenu(false);
  });

  document.addEventListener("click", (event) => {
    if (
      nav.classList.contains("open") &&
      !nav.contains(event.target) &&
      !menuBtn.contains(event.target)
    ) {
      setMenu(false);
    }
  });
}

const header = document.getElementById("header");
const progress = document.getElementById("progress");
let scrollTicking = false;

const updateScroll = () => {
  scrollTicking = false;
  const y = window.scrollY || window.pageYOffset;

  if (header) header.classList.toggle("scrolled", y > 24);

  if (progress) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    progress.style.transform = `scaleX(${ratio})`;
  }

  const fold = window.innerHeight * 0.92;
  document.querySelectorAll(".reveal:not(.visible)").forEach((el) => {
    if (el.getBoundingClientRect().top < fold) el.classList.add("visible");
  });
};

window.addEventListener(
  "scroll",
  () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScroll);
    }
  },
  { passive: true }
);
window.addEventListener("resize", updateScroll);
updateScroll();

const revealEls = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window && !reduceMotion) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
  );

  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("visible"));
}

document.querySelectorAll(".spot").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });
});

const typedEl = document.getElementById("typed");
const typedWords = [
  "лендинг для кофейни",
  "бот записи для барбершопа",
  "калькулятор ремонта",
  "бот для вашего бизнеса"
];

if (typedEl) {
  if (reduceMotion) {
    typedEl.textContent = typedWords[0];
  } else {
    let wordIndex = 0;
    let charIndex = 0;
    let deleting = false;

    const typeTick = () => {
      const word = typedWords[wordIndex];
      charIndex += deleting ? -1 : 1;
      typedEl.textContent = word.slice(0, charIndex);

      let delay = deleting ? 32 : 58 + Math.random() * 46;

      if (!deleting && charIndex === word.length) {
        deleting = true;
        delay = 2000;
      } else if (deleting && charIndex === 0) {
        deleting = false;
        wordIndex = (wordIndex + 1) % typedWords.length;
        delay = 420;
      }

      window.setTimeout(typeTick, delay);
    };

    typeTick();
  }
}

const heroVisual = document.getElementById("heroVisual");

if (heroVisual && !reduceMotion && window.matchMedia("(pointer: fine)").matches) {
  const layers = heroVisual.querySelectorAll("[data-parallax]");
  let raf = 0;
  let targetX = 0;
  let targetY = 0;

  const applyParallax = () => {
    raf = 0;
    layers.forEach((layer) => {
      const depth = parseFloat(layer.dataset.parallax) || 0;
      layer.style.transform = `translate3d(${(targetX * depth * 100).toFixed(2)}px, ${(
        targetY *
        depth *
        100
      ).toFixed(2)}px, 0)`;
    });
  };

  heroVisual.addEventListener("pointermove", (event) => {
    const rect = heroVisual.getBoundingClientRect();
    targetX = (event.clientX - rect.left) / rect.width - 0.5;
    targetY = (event.clientY - rect.top) / rect.height - 0.5;
    if (!raf) raf = requestAnimationFrame(applyParallax);
  });

  heroVisual.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
    if (!raf) raf = requestAnimationFrame(applyParallax);
  });
}

const heroChat = document.getElementById("heroChat");
const floatNotify = document.getElementById("floatNotify");

const heroTexts = {
  greeting: "Привет! Помогу записаться в барбершоп.",
  user: "Стрижка, сегодня, 19:00",
  reply: "Готово! Алексей ждёт вас в 19:00"
};

const confirmData = {
  title: "Запись подтверждена",
  meta: "Стрижка · 1 500 ₽ · 45 минут"
};

const checkIcon =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';

const buildBubble = (who, text) => {
  const bubble = document.createElement("div");
  bubble.className = "mock-msg" + (who === "user" ? " user" : "");
  bubble.textContent = text;
  return bubble;
};

const buildConfirm = (item) => {
  const card = document.createElement("div");
  card.className = "mock-confirm";
  card.innerHTML = `<span class="mock-check">${checkIcon}</span><span class="mock-confirm-copy"><strong>${item.title}</strong><span class="mock-confirm-meta">${item.meta}</span></span>`;
  return card;
};

const buildTyping = () => {
  const bubble = document.createElement("div");
  bubble.className = "mock-msg typing";
  bubble.innerHTML = '<span class="typing-dots"><i></i><i></i><i></i></span>';
  return bubble;
};

let heroRun = 0;

async function runHeroChat() {
  if (!heroChat) return;
  const run = ++heroRun;

  if (reduceMotion) {
    heroChat.innerHTML = "";
    heroChat.append(
      buildBubble("bot", heroTexts.greeting),
      buildBubble("user", heroTexts.user),
      buildBubble("bot", heroTexts.reply),
      buildConfirm(confirmData)
    );
    if (floatNotify) floatNotify.classList.add("show");
    return;
  }

  while (run === heroRun) {
    heroChat.innerHTML = "";
    heroChat.append(
      buildBubble("bot", heroTexts.greeting),
      buildBubble("user", heroTexts.user)
    );
    if (floatNotify) floatNotify.classList.remove("show");

    await sleep(650);
    if (run !== heroRun) return;

    heroChat.appendChild(buildTyping());
    await sleep(700);
    if (run !== heroRun) return;

    const typing = heroChat.querySelector(".typing");
    if (typing) typing.remove();

    const reply = buildBubble("bot", "");
    heroChat.appendChild(reply);

    for (let i = 1; i <= heroTexts.reply.length; i += 1) {
      reply.textContent = heroTexts.reply.slice(0, i);
      await sleep(22 + Math.random() * 12);
      if (run !== heroRun) return;
    }

    await sleep(320);
    if (run !== heroRun) return;

    heroChat.appendChild(buildConfirm(confirmData));
    if (floatNotify) floatNotify.classList.add("show");

    await sleep(3800);
    if (run !== heroRun) return;

    if (floatNotify) floatNotify.classList.remove("show");
    await sleep(450);
  }
}

runHeroChat();
