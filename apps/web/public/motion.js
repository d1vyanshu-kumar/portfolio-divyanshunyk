!function(){"use strict";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  const haptics = {
    available: "vibrate" in navigator,
    on: true,
    play: function(type = "tap") {
      if (!this.on || !this.available) return;
      try {
        if (type === "tap") navigator.vibrate(8);
        else if (type === "detent") navigator.vibrate(14);
        else if (type === "warning") navigator.vibrate([15, 40, 20]);
      } catch(e) {}
    },
    set: function(val) { this.on = !!val; }
  };

  function haptic(type = "tap", x) {
    haptics.play(type);
    if (window.sound) window.sound.play(type, { x });
  }

  function idle(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 2500 });
    else setTimeout(fn, 1000);
  }

  function show(el) {
    el.classList.add("visible");
  }

  // Toast / notification helper
  function toast(msg, duration = 2200, opts = {}) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;pointer-events:none;";
      document.body.appendChild(container);
    }
    const t = document.createElement("div");
    t.className = "toast";
    t.style.cssText = "padding:8px 16px;border-radius:99px;background:var(--fg);color:var(--bg);font:500 12.5px/1 var(--mono);box-shadow:0 8px 24px rgba(0,0,0,0.25);opacity:0;transform:translateY(8px);transition:all 0.3s cubic-bezier(0.16, 1, 0.3, 1);display:flex;align-items:center;gap:8px;";
    t.innerHTML = (opts.icon ? `<span style="display:inline-block;width:14px;height:14px;">${opts.icon}</span>` : "") + `<span>${msg}</span>`;
    container.appendChild(t);
    requestAnimationFrame(() => {
      t.style.opacity = "1";
      t.style.transform = "translateY(0)";
    });
    setTimeout(() => {
      t.style.opacity = "0";
      t.style.transform = "translateY(-4px)";
      setTimeout(() => t.remove(), 350);
    }, duration);
  }

  window.motion = {
    reduced: reducedMotion,
    finePointer,
    haptics,
    haptic,
    idle,
    show,
    toast,
    sound: (name, opts) => window.sound && window.sound.play(name, opts),
    spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    easeOut: "cubic-bezier(0.16, 1, 0.3, 1)"
  };
}();
