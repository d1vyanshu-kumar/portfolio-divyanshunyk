!function(){"use strict";
  let instanceCount = 0;

  // Mathematically calibrated eye constants for Divyanshu Kumar's desk sketch (576x576, y220 crop showing peace sign ✌️)
  // Left eye: cx=150, cy=69, r=9.5, upper lid curve y = a*x^2 + b*x + c
  // Right eye: cx=244, cy=147, r=8.5, upper lid curve y = a*x^2 + b*x + c
  const EYES = [
    {
      cx: 152,
      cy: 150,
      r: 9.0,
      lid: [0, 0.85, 0],
      min: -8,
      max: 8
    },
    {
      cx: 240,
      cy: 231,
      r: 8.0,
      lid: [0, 0.55, 0],
      min: -7,
      max: 7
    }
  ];

  const EYES_FOOTER = [
    {
      cx: 174,
      cy: 237,
      r: 6.8,
      ry: 6.2,
      lid: [0, -0.05, 0],
      min: -8,
      max: 8
    },
    {
      cx: 275,
      cy: 221,
      r: 6.8,
      ry: 6.2,
      lid: [0, -0.05, 0],
      min: -7,
      max: 7
    }
  ];

  const t = (e, x) => e.lid[0]*x*x + e.lid[1]*x + e.lid[2];

  const QUOTES = {
    hello: [
      "hi :) welcome.",
      "hey. make yourself at home.",
      "hello there. inspecting the wal?",
      "hi :) good to see you."
    ],
    awake: [
      "oh! i wasn't sleeping, just waiting for the next flush.",
      "huh? i'm up, i'm up.",
      "phew, zero deadlocks.",
      "back online. zero data loss."
    ],
    dark: [
      "who turned off the lights?",
      "finally, dark mode for the terminal.",
      "nice. easier on the eyes.",
      "lights out. time to inspect logs."
    ],
    warm: [
      "ah, warm amber mode. gentle on the eyes.",
      "dawn sepia mode. nice and cozy.",
      "warm glow activated. back to deep focus."
    ],
    light: [
      "whoa, too bright!",
      "daylight mode activated.",
      "ah, sunlight."
    ],
    poke: [
      "hm? yes?",
      "profiler overhead is only 2% :)",
      "are you load testing me?",
      "cache miss. try again.",
      "careful, don't trigger a failover.",
      "hey! i'm running a benchmark."
    ],
    annoyed: [
      "okay, okay, that's enough pings.",
      "rate limiter is about to kick in.",
      "stop it, you're flooding the queue.",
      "seriously? my latency is spiking."
    ],
    lots: "you've clicked me {n} times. we're officially friends now.",
    flirt: [
      "is this your way of reviewing my PR? :)",
      "keep poking and i'll think you like distributed consensus.",
      "you could've just emailed me, you know :)"
    ],
    bye: [
      "talk soon :)",
      "i reply fast. promise.",
      "don't leave me on read.",
      "see you in my inbox :)",
      "i read every email."
    ]
  };

  function createMe(container, options = {}) {
    const id = "me" + (++instanceCount);
    container.classList.add("me");
    container.setAttribute("role", "img");
    container.setAttribute("aria-label", "hand-drawn sketch of divyanshu kumar at desk with peace sign and tracking eyes");

    try { localStorage.removeItem("avatar-mode"); } catch(e) {}
    const currentMode = "sketch";

    const isFooter = container.dataset.avatar === 'footer' || container.classList.contains('pile-me');
    const activeEyes = isFooter ? EYES_FOOTER : EYES;

    if (isFooter) {
      container.setAttribute("aria-label", "hand-drawn portrait sketch of divyanshu kumar in the footer pile with tracking eyes");
      container.innerHTML = `
        <div class="me-art">
          <div class="me-photo-card">
            <img class="me-base" src="/photo/me-footer-base.png?v=8" alt="Divyanshu Kumar" draggable="false" />
            <svg class="me-face" viewBox="0 0 461 461" aria-hidden="true">
              <defs>
                <clipPath id="${id}-l">
                  <path d="M 152 241 Q 175 231 196 236 Q 174 246 152 241 Z" />
                </clipPath>
                <clipPath id="${id}-r">
                  <path d="M 252 223 Q 276 215 301 221 Q 276 229 252 223 Z" />
                </clipPath>
              </defs>
              <g clip-path="url(#${id}-l)">
                <ellipse class="me-pupil me-pupil-l" cx="174" cy="237" rx="6.8" ry="6.2" />
              </g>
              <g clip-path="url(#${id}-r)">
                <ellipse class="me-pupil me-pupil-r" cx="275" cy="221" rx="6.8" ry="6.2" />
              </g>
            </svg>
            <div class="me-glare" aria-hidden="true"></div>
          </div>
        </div>
        <p class="me-say" aria-hidden="true"></p>
      `;
    } else {
      container.innerHTML = `
        <div class="me-art">
          <div class="me-photo-card">
            <img class="me-base" src="/photo/me-base.png?v=5" alt="Divyanshu Kumar" draggable="false" />
            <svg class="me-face" viewBox="0 0 576 576" aria-hidden="true">
              <defs>
                <clipPath id="${id}-l">
                  <path d="M 122 134 Q 135 124 148 132 Q 162 144 171 168 Q 152 168 136 156 Q 126 144 122 134 Z" />
                </clipPath>
                <clipPath id="${id}-r">
                  <path d="M 212 222 Q 228 212 242 220 Q 252 232 253 245 Q 242 248 228 241 Q 218 232 212 222 Z" />
                </clipPath>
              </defs>
              <g clip-path="url(#${id}-l)">
                <ellipse class="me-pupil me-pupil-l" cx="152" cy="150" rx="9" ry="8.5" />
              </g>
              <g clip-path="url(#${id}-r)">
                <ellipse class="me-pupil me-pupil-r" cx="240" cy="231" rx="8" ry="8.5" />
              </g>
            </svg>
            <div class="me-glare" aria-hidden="true"></div>
          </div>
        </div>
        <p class="me-say" aria-hidden="true"></p>
      `;
    }

    const card = container.querySelector(".me-photo-card");
    const glare = container.querySelector(".me-glare");
    const sayEl = container.querySelector(".me-say");
    const baseImg = container.querySelector(".me-base");
    const faceSvg = container.querySelector(".me-face");
    const pupils = [container.querySelector(".me-pupil-l"), container.querySelector(".me-pupil-r")];

    const bubbleTarget = container.dataset.bubble && document.querySelector(container.dataset.bubble);
    if (bubbleTarget) bubbleTarget.appendChild(sayEl);

    // Eye dynamics state
    const L = { lx: 0, ly: 0, open: 1 };
    const E = { lx: 0, ly: 0.1, open: 1 };
    let curRotX = 0, curRotY = 0, targetRotX = 0, targetRotY = 0;
    let sleepState = 0, lastActive = performance.now();
    let sayTimer = null, typeTimer = null;
    let pokes = 0, lastPoke = 0;
    let rafId = null;

    function syncImage() {
      if (!baseImg) return;
      const isDark = document.documentElement.classList.contains("dark");
      const isWarm = document.documentElement.classList.contains("warm");
      if (isFooter) {
        baseImg.src = isWarm ? "/photo/me-footer-base-warm.png?v=8" : (isDark ? "/photo/me-footer-base-dark.png?v=8" : "/photo/me-footer-base.png?v=8");
      } else {
        baseImg.src = isWarm ? "/photo/me-base-warm.png?v=5" : (isDark ? "/photo/me-base-dark.png?v=5" : "/photo/me-base.png?v=5");
      }
      if (faceSvg) faceSvg.style.display = "block";
    }
    syncImage();

    function renderEyes() {
      activeEyes.forEach((eye, i) => {
        const nx = eye.cx + (eye.min + (eye.max - eye.min) * (L.lx + 1) / 2);
        const a = eye.cy - t(eye, eye.cx);
        const ny = t(eye, nx) + a + (isFooter ? 3.0 : 4.5) * L.ly;
        const ry = Math.max(0.4, (eye.ry || eye.r) * L.open);
        const pupil = pupils[i];
        if (pupil) {
          pupil.setAttribute("cx", nx.toFixed(2));
          pupil.setAttribute("cy", ny.toFixed(2));
          pupil.setAttribute("rx", eye.r.toFixed(2));
          pupil.setAttribute("ry", ry.toFixed(2));
        }
      });
    }

    function renderTilt() {
      curRotX += 0.15 * (targetRotX - curRotX);
      curRotY += 0.15 * (targetRotY - curRotY);

      L.lx += 0.22 * (E.lx - L.lx);
      L.ly += 0.22 * (E.ly - L.ly);
      L.open += 0.45 * (E.open - L.open);

      renderEyes();

      if (card) {
        card.style.transform = `perspective(400px) rotateX(${curRotX.toFixed(2)}deg) rotateY(${curRotY.toFixed(2)}deg) scale3d(1, 1, 1)`;
      }
      if (glare) {
        const gx = 50 + curRotY * 3;
        const gy = 50 - curRotX * 3;
        glare.style.background = `radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.2) 0%, transparent 60%)`;
      }

      if (
        Math.abs(targetRotX - curRotX) > 0.05 ||
        Math.abs(targetRotY - curRotY) > 0.05 ||
        Math.abs(E.lx - L.lx) > 0.005 ||
        Math.abs(E.ly - L.ly) > 0.005 ||
        Math.abs(E.open - L.open) > 0.005
      ) {
        rafId = requestAnimationFrame(renderTilt);
      } else {
        rafId = null;
      }
    }

    function scheduleTilt() {
      if (!rafId) rafId = requestAnimationFrame(renderTilt);
    }

    function lookAt(x, y) {
      if (sleepState === 2) return;
      const rect = container.getBoundingClientRect();
      const faceX = isFooter ? rect.left + rect.width * 0.48 : rect.left + rect.width * 0.35;
      const faceY = isFooter ? rect.top + rect.height * 0.52 : rect.top + rect.height * 0.22;

      E.lx = Math.max(-1, Math.min(1, (x - faceX) / (2.2 * rect.width)));
      E.ly = Math.max(-1, Math.min(1, (y - faceY) / (2.5 * rect.height)));

      targetRotY = Math.min(Math.max(E.lx * 10, -12), 12);
      targetRotX = Math.min(Math.max(-E.ly * 10, -12), 12);

      scheduleTilt();
    }

    let isBlinking = false;
    function blink(times = 1) {
      if (isBlinking || sleepState === 2) return;
      isBlinking = true;
      E.open = 0.04;
      scheduleTilt();
      setTimeout(() => {
        E.open = 1;
        scheduleTilt();
        isBlinking = false;
        if (times > 1) {
          setTimeout(() => blink(times - 1), 140);
        }
      }, 110);
    }

    function say(text, duration = 2400) {
      clearTimeout(sayTimer);
      clearInterval(typeTimer);
      sayEl.textContent = "";
      sayEl.classList.add("on");

      let idx = 0;
      typeTimer = setInterval(() => {
        sayEl.textContent = text.slice(0, ++idx);
        if (idx >= text.length) clearInterval(typeTimer);
      }, 35);

      if (window.sound) {
        const rect = container.getBoundingClientRect();
        window.sound.voice(text, rect.left + rect.width / 2, 0.038);
      }

      sayTimer = setTimeout(() => {
        sayEl.classList.remove("on");
      }, duration + 35 * text.length);
    }

    function mood(classes = [], duration = 2000) {
      blink();
    }

    function poke() {
      const now = performance.now();
      lastActive = now;
      pokes++;

      if (sleepState === 2) {
        wake();
        return;
      }

      if (window.motion) window.motion.haptics.play("tap");
      if (window.sound) window.sound.play("boop", { x: container.getBoundingClientRect().left });

      container.classList.remove("shake", "flinch");
      void container.offsetWidth;
      container.classList.add("shake");

      blink();

      if (pokes % 7 === 0) {
        say("peace out ✌️ let's build something fast.", 2200);
        return;
      }

      if (pokes % 8 === 0) {
        say(QUOTES.lots.replace("{n}", pokes), 2600);
      } else if (now - lastPoke < 1200 && pokes >= 4) {
        say(QUOTES.annoyed[Math.floor(Math.random() * QUOTES.annoyed.length)], 1800);
      } else {
        say(QUOTES.poke[Math.floor(Math.random() * QUOTES.poke.length)], 1600);
      }
      lastPoke = now;
    }

    // Sleep state when idle
    let sleepInterval = null;
    let zzzEl = null;

    function sleep() {
      if (sleepState === 2) return;
      sleepState = 2;
      container.classList.add("asleep");
      targetRotX = 4;
      targetRotY = 0;
      E.open = 0.04;
      scheduleTilt();

      if (!zzzEl) {
        zzzEl = document.createElement("span");
        zzzEl.className = "me-zzz";
        (bubbleTarget || container).appendChild(zzzEl);
      }

      ["z", "z", "Z"].forEach((letter, i) => {
        setTimeout(() => {
          if (sleepState !== 2) return;
          const s = document.createElement("span");
          s.textContent = letter;
          s.style.setProperty("--z", `${12 + 4 * i}px`);
          s.addEventListener("animationend", () => s.remove());
          zzzEl.appendChild(s);
        }, 400 * i);
      });
      sleepInterval = setTimeout(sleep, 3200);
    }

    function wake() {
      if (sleepState === 0) return;
      const wasSleeping = sleepState === 2;
      sleepState = 0;
      clearTimeout(sleepInterval);
      if (zzzEl) zzzEl.textContent = "";
      container.classList.remove("asleep");
      targetRotX = 0;
      targetRotY = 0;
      E.open = 1;
      scheduleTilt();
      lastActive = performance.now();

      if (wasSleeping) {
        container.classList.add("flinch");
        blink(2);
        say(QUOTES.awake[Math.floor(Math.random() * QUOTES.awake.length)], 1800);
      }
    }

    // Double click gives playful peace sign nod
    container.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      blink(2);
      say("peace out ✌️ let's build.", 2000);
    });

    // Listen to window pointer movements
    window.addEventListener("pointermove", e => {
      lastActive = performance.now();
      if (sleepState === 2) wake();
      lookAt(e.clientX, e.clientY);
    }, { passive: true });

    // Periodic check for idle / natural blinks
    setInterval(() => {
      const now = performance.now();
      if (now - lastActive > 24000 && sleepState === 0) {
        sleep();
      } else if (sleepState === 0 && Math.random() < 0.35) {
        blink(Math.random() < 0.2 ? 2 : 1);
      }
    }, 3500);

    container.addEventListener("click", poke);

    // Initial greeting on intersection
    new IntersectionObserver(([entry], obs) => {
      if (entry.isIntersecting) {
        obs.disconnect();
        setTimeout(() => {
          blink();
          say(QUOTES.hello[Math.floor(Math.random() * QUOTES.hello.length)], 2200);
        }, 1200);
      }
    }, { threshold: 0.3 }).observe(container);

    // React strictly to theme changes & swap images (ignore sound-off or unrelated classes)
    function getCurrentTheme() {
      if (document.documentElement.classList.contains("warm")) return "warm";
      if (document.documentElement.classList.contains("dark")) return "dark";
      return "light";
    }

    let lastKnownTheme = getCurrentTheme();

    new MutationObserver(() => {
      const currentTheme = getCurrentTheme();
      if (currentTheme === lastKnownTheme) {
        return; // Only react when visual theme actually toggles
      }
      lastKnownTheme = currentTheme;
      syncImage();
      let quote;
      if (currentTheme === "warm") {
        quote = QUOTES.warm[Math.floor(Math.random() * QUOTES.warm.length)];
      } else if (currentTheme === "dark") {
        quote = QUOTES.dark[Math.floor(Math.random() * QUOTES.dark.length)];
      } else {
        quote = QUOTES.light[Math.floor(Math.random() * QUOTES.light.length)];
      }
      say(quote, 2000);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    renderEyes();

    return {
      el: container,
      say,
      mood,
      poke,
      wake,
      blink,
      syncImage
    };
  }

  function init() {
    document.querySelectorAll("[data-me]").forEach(el => {
      if (!el._me) el._me = createMe(el);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}();
