!function(){"use strict";
  const quoteEl = document.getElementById("quote");
  const textEl = document.getElementById("q-text");
  const nameEl = document.getElementById("q-name");
  const roleEl = document.getElementById("q-role");
  const countEl = document.getElementById("q-count");
  const peopleContainer = document.getElementById("q-people");
  if (!quoteEl || !textEl || !nameEl || !roleEl) return;

  const TESTIMONIALS = [
    {
      quote: "He took strong architectural ownership of the host-based Debezium pipeline deployment, mastering Quarkus internals and shipping robust code that seamlessly integrates into the enterprise platform.",
      name: "GSoC Mentor Team",
      role: "Debezium Platform, Red Hat"
    },
    {
      quote: "His proactive approach to edge-case handling and rigorous testing standards ensured the components worked reliably on both high-end hardware and resource-constrained environments.",
      name: "Core Engineering Mentor",
      role: "MIT App Inventor"
    },
    {
      quote: "He doesn't just write code that works on the happy path. He digs into the failure modes, concurrency race conditions, and writes extensive regression suites before asking for review.",
      name: "Distributed Systems Collaborator",
      role: "Open Source Ecosystem"
    }
  ];

  let curIdx = 0;
  let isTransitioning = false;

  function renderQuote(idx) {
    if (isTransitioning) return;
    curIdx = (idx + TESTIMONIALS.length) % TESTIMONIALS.length;
    const item = TESTIMONIALS[curIdx];

    isTransitioning = true;
    quoteEl.classList.add("out");

    setTimeout(() => {
      textEl.textContent = item.quote;
      nameEl.textContent = item.name;
      roleEl.textContent = item.role;
      if (countEl) countEl.textContent = `${curIdx + 1} / ${TESTIMONIALS.length}`;

      document.querySelectorAll(".q-person").forEach((p, i) => {
        p.classList.toggle("on", i === curIdx);
      });

      quoteEl.classList.remove("out");
      isTransitioning = false;
    }, 240);
  }

  // Create indicator pills
  if (peopleContainer) {
    peopleContainer.innerHTML = "";
    TESTIMONIALS.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `q-person ${idx === 0 ? "on" : ""}`;
      btn.setAttribute("aria-label", `${item.name}, ${item.role}`);
      btn.addEventListener("click", () => {
        if (idx !== curIdx) {
          if (window.sound) window.sound.play("flip", { x: btn.getBoundingClientRect().left });
          renderQuote(idx);
        }
      });
      peopleContainer.appendChild(btn);
    });
  }

  // Swipe support
  let touchStartX = 0;
  quoteEl.addEventListener("pointerdown", e => { touchStartX = e.clientX; });
  quoteEl.addEventListener("pointerup", e => {
    const dx = e.clientX - touchStartX;
    if (Math.abs(dx) > 40) {
      if (window.sound) window.sound.play("flip", { x: e.clientX });
      renderQuote(curIdx + (dx > 0 ? -1 : 1));
    }
  });

  document.addEventListener("keydown", e => {
    if (e.target.closest("input, textarea")) return;
    if (e.key === "ArrowRight") renderQuote(curIdx + 1);
    else if (e.key === "ArrowLeft") renderQuote(curIdx - 1);
  });
}();
