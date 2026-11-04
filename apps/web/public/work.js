!function(){"use strict";
  // The long version expander
  const moreBtn = document.getElementById("more-btn");
  const highlights = document.getElementById("highlights");
  if (moreBtn && highlights) {
    moreBtn.addEventListener("click", () => {
      const isExpanded = !highlights.classList.contains("all");
      highlights.classList.toggle("all", isExpanded);
      moreBtn.setAttribute("aria-expanded", String(isExpanded));
      moreBtn.querySelector("span").textContent = isExpanded ? "show less" : "the long version";
      if (window.sound) window.sound.play(isExpanded ? "open" : "close", { x: window.innerWidth / 2 });
    });
  }

  // Collapsible role rows
  document.querySelectorAll(".role-row > .role-head").forEach(head => {
    head.addEventListener("click", e => {
      const row = head.parentElement;
      const isOpen = !row.classList.contains("open");
      row.classList.toggle("open", isOpen);
      head.setAttribute("aria-expanded", String(isOpen));
      if (window.sound) window.sound.play(isOpen ? "open" : "close", { x: e.clientX });
    });
  });

  // Interactive tl;dr chat thread
  const tldrBtn = document.getElementById("tldr-btn");
  const tldrThread = document.getElementById("tldr-thread");
  const tldrMsgs = document.getElementById("tldr-msgs");
  const tldrStatus = document.getElementById("tldr-status");

  if (tldrBtn && tldrThread && tldrMsgs && tldrStatus) {
    const CHAT_SCRIPT = [
      ["out", "tl;dr?"],
      ["in", "joined Debezium (Red Hat) as a GSoC contributor when host-based pipelines were still open architectural problems."],
      ["in", "over time, i owned the end-to-end bare-metal orchestrator: Quarkus CDI selection, zero-dependency OpenSSH config parser, and deadlock-free scheduling."],
      ["out", "what was the best part?"],
      ["in", "designing it to compile into the exact same unified native binary as the Kubernetes operator with zero performance degradation."],
      ["in", "and seeing bare-metal deployments drop to 10m 43s with automated Ansible verification."],
      ["out", "and the hard part?"],
      ["in", "concurrency. preventing deadlocks across conductor threads while orchestrating multiple host discovery daemons simultaneously."],
      ["in", "the long version with full metrics and PRs is right below :)"]
    ];

    let chatCounter = 0;
    const wait = ms => new Promise(r => setTimeout(r, ms));

    function appendRow(type, html) {
      const row = document.createElement("div");
      row.className = `row ${type}`;
      row.innerHTML = (type === "in" ? '<span class="pic" aria-hidden="true"></span>' : "") + html;
      tldrMsgs.appendChild(row);
      return row;
    }

    function setTyping(isTyping) {
      tldrStatus.textContent = isTyping ? "typing…" : "online";
      tldrStatus.classList.toggle("is-typing", isTyping);
    }

    tldrBtn.addEventListener("click", async e => {
      const isOpen = !tldrThread.classList.contains("open");
      tldrThread.classList.toggle("open", isOpen);
      tldrBtn.setAttribute("aria-expanded", String(isOpen));
      if (window.sound) window.sound.play(isOpen ? "open" : "close", { x: e.clientX });

      if (!isOpen) {
        chatCounter++;
        setTyping(false);
        return;
      }

      const curId = ++chatCounter;
      tldrMsgs.innerHTML = "";
      await wait(300);

      for (const [sender, text] of CHAT_SCRIPT) {
        if (curId !== chatCounter) return;

        if (sender === "out") {
          const row = appendRow("out", `
            <div class="bubble">
              ${text}
              <span class="ticks">
                <svg class="dbl-tick" viewBox="0 0 16 11" aria-hidden="true">
                  <path d="M1.5 6 4.6 9.1 11.2 2.2" />
                  <path d="M7.7 8.2 8.6 9.1 15.2 2.2" />
                </svg>
              </span>
            </div>
          `);
          if (window.sound) window.sound.play("msgOut", { x: e.clientX });
          await wait(500);
          row.querySelector(".ticks")?.classList.add("read");
          if (window.sound) window.sound.play("read", { x: e.clientX });
          await wait(300);
        } else {
          setTyping(true);
          const typingBubble = appendRow("in", '<div class="bubble typing"><i></i><i></i><i></i></div>');
          const keySound = setInterval(() => {
            if (window.sound) window.sound.play("key", { x: e.clientX });
          }, 140);

          await wait(Math.min(1000, Math.max(500, text.length * 12)));
          clearInterval(keySound);
          typingBubble.remove();
          setTyping(false);

          if (curId !== chatCounter) return;
          appendRow("in", `<div class="bubble">${text}</div>`);
          if (window.sound) window.sound.play("msgIn", { x: e.clientX });
          await wait(250);
        }
      }
    });
  }
}();
