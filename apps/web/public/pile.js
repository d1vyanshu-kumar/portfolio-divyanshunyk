!function() {
  "use strict";

  function initPile() {
    const pileEl = document.querySelector(".pile");
    const itemsContainer = document.querySelector(".pile-items");
    const tidyBtn = document.querySelector("[data-tidy]");
    const pipeNodes = document.querySelectorAll(".pipe-node");
    const pipeArrows = document.querySelectorAll(".pipe-arrow");
    if (!pileEl || !itemsContainer || !window.PILE_ITEMS) return;

    const items = [];
    const GRAVITY = 0.65;
    const BOUNCE = 0.42;
    const FRICTION = 0.94;
    let pileHeight = pileEl.clientHeight;
    let pileWidth = pileEl.clientWidth;

    // Pair relations mapping for witty dialogues
    const PAIRINGS = {
      "debezium+postgres": "Debezium captures PostgreSQL mutations directly from pg_wal replication slots with <1ms latency!",
      "postgres+debezium": "PostgreSQL transaction logs stream into Debezium without ever hitting the query engine!",
      "debezium+kafka": "Debezium streams change events into Kafka partitions with exactly-once consumer semantics!",
      "kafka+debezium": "Kafka absorbs 80,000 CDC events/sec from Debezium with zero buffer lag!",
      "docker+k8s": "Docker builds multi-stage 42MB scratch images; Kubernetes orchestrates them across nodes!",
      "k8s+docker": "Kubernetes schedules lightweight container pods with custom PodDisruptionBudgets!",
      "k8s+prom": "Prometheus scrapes Kubernetes pods; Grafana alerts on p99 spikes before users notice!",
      "prom+k8s": "Prometheus metrics monitor cluster memory pressure to prevent rogue OOMKills!",
      "postgres+kafka": "End-to-end CDC architecture: PostgreSQL mutations replicated in real-time to Kafka!",
      "kafka+postgres": "Event-driven replication: Kafka pipelines sink data back into replica analytical stores!",
      "linux+docker": "Linux kernel cgroups & namespaces: the real engines powering every single container!",
      "docker+linux": "eBPF probes trace Linux socket writes directly inside containerized microservices!",
      "terraform+k8s": "Terraform provisions the VPCs and cloud clusters; Helm deploys the workloads with IaC!",
      "k8s+terraform": "Declarative infra: Terraform manages state locks so cluster provisioning never conflicts!"
    };

    // Helper to talk via avatar
    let speechDebounce = 0;
    function avatarSpeak(text, mood = ["mouth-smile"], duration = 2800) {
      const now = performance.now();
      if (now - speechDebounce < 700) return;
      speechDebounce = now;

      const me = document.querySelector(".pile-me")?._me ||
                 document.querySelector(".pile-me [data-me]")?._me ||
                 document.querySelector("[data-me]")?._me;
      if (me) {
        me.wake();
        me.blink(2);
        me.say(text, duration);
      }
    }

    // Highlight pipeline nodes
    function highlightPipeline(pipeId, related = []) {
      pipeNodes.forEach(node => {
        const id = node.dataset.pipe;
        const isTarget = id === pipeId;
        const isRel = related.includes(id);
        node.classList.toggle("active", isTarget || isRel);
      });
      pipeArrows.forEach(arrow => {
        arrow.classList.toggle("active", Boolean(pipeId));
      });
    }

    function clearPipelineHighlight() {
      pipeNodes.forEach(node => node.classList.remove("active"));
      pipeArrows.forEach(arrow => arrow.classList.remove("active"));
    }

    // Initialize item elements
    window.PILE_ITEMS.forEach((def) => {
      const el = document.createElement("div");
      el.className = "pile-item in";
      el.style.width = `${def.width}px`;
      el.style.height = `${def.height}px`;
      el.innerHTML = def.svg;
      el.setAttribute("aria-label", def.name);
      el.setAttribute("role", "img");

      itemsContainer.appendChild(el);

      const item = {
        def,
        el,
        x: def.initX || 20,
        y: pileHeight - def.height - 20,
        baseX: def.initX || 20,
        baseY: pileHeight - def.height - 22,
        baseR: def.initR || 0,
        vx: 0,
        vy: 0,
        r: def.initR || 0,
        vr: 0,
        isHeld: false,
        isSettled: true,
        storyIdx: 0,
        hasInteracted: false
      };

      setupItemDrag(item);
      items.push(item);
    });

    // Responsive sticker size calculation across all viewports
    function getResponsiveItemSize(containerWidth) {
      if (containerWidth < 360) return 46;
      if (containerWidth < 440) return 52;
      if (containerWidth < 600) return 58;
      if (containerWidth < 768) return 66;
      if (containerWidth < 1024) return 74;
      return 80;
    }

    // Proportional responsive layout calculation for any screen size (mobile, tablet, desktop)
    function updateBasePositions(reposition = false) {
      pileHeight = pileEl.clientHeight;
      pileWidth = pileEl.clientWidth;
      if (pileWidth === 0 || pileHeight === 0) return;

      const currentSize = getResponsiveItemSize(pileWidth);
      const isMobile = pileWidth < 600;
      const meEl = pileEl.querySelector(".pile-me");
      const meLeft = meEl ? meEl.offsetLeft : (pileWidth - (isMobile ? 105 : 160));
      const availWidth = Math.max(120, meLeft - 16);
      const num = items.length;
      if (num === 0) return;

      items.forEach(item => {
        item.w = currentSize;
        item.h = currentSize;
        item.el.style.width = `${currentSize}px`;
        item.el.style.height = `${currentSize}px`;
      });

      const totalItemW = num * currentSize;
      const canFitGaps = availWidth >= (totalItemW + (num - 1) * 4);
      let currentX = 6;
      const gap = canFitGaps ? Math.min(14, (availWidth - totalItemW) / Math.max(1, num - 1)) : 0;
      const step = canFitGaps ? 0 : Math.max(14, (availWidth - currentSize) / Math.max(1, num - 1));

      items.forEach((item, idx) => {
        if (canFitGaps) {
          item.baseX = Math.round(currentX);
          currentX += currentSize + gap;
          item.baseY = Math.max(8, pileHeight - currentSize - 20);
        } else {
          item.baseX = Math.round(6 + idx * step);
          item.baseY = Math.max(8, pileHeight - currentSize - (16 + (idx % 2) * 5));
        }
        item.baseR = item.def.initR;

        if (reposition || (!item.hasInteracted && item.isSettled)) {
          item.x = item.baseX;
          item.y = item.baseY;
          item.r = item.baseR;
          updateItemTransform(item);
        }
      });
    }

    // Call once initially to lay out stickers perfectly across screen width
    updateBasePositions(true);

    window.addEventListener("resize", () => {
      updateBasePositions(false);
    });

    function updateItemTransform(item) {
      item.el.style.transform = `translate(${item.x}px, ${item.y}px) rotate(${item.r}deg)`;
    }

    let heldItem = null;
    let dragOffset = { x: 0, y: 0 };
    let lastPos = { x: 0, y: 0, t: 0 };

    function setupItemDrag(item) {
      item.el.addEventListener("pointerdown", e => {
        e.preventDefault();
        heldItem = item;
        item.isHeld = true;
        item.isSettled = false;
        item.hasInteracted = true;
        item.el.classList.add("held");

        const rect = pileEl.getBoundingClientRect();
        dragOffset.x = (e.clientX - rect.left) - item.x;
        dragOffset.y = (e.clientY - rect.top) - item.y;
        lastPos = { x: e.clientX, y: e.clientY, t: performance.now() };

        try { item.el.setPointerCapture(e.pointerId); } catch (_) {}
        if (window.sound) window.sound.play("tick", { x: e.clientX });
        if (window.motion) window.motion.haptics.play("tap");

        // Highlight pipeline relation
        highlightPipeline(item.def.pipeId, item.def.relations);

        // Tell a story about this tool
        const stories = item.def.stories || [];
        if (stories.length > 0) {
          const story = stories[item.storyIdx % stories.length];
          item.storyIdx++;
          avatarSpeak(story, ["brows-up"], 3400);
        }
      });

      item.el.addEventListener("pointermove", e => {
        if (!item.isHeld) return;
        const rect = pileEl.getBoundingClientRect();
        const curX = (e.clientX - rect.left) - dragOffset.x;
        const curY = (e.clientY - rect.top) - dragOffset.y;

        const now = performance.now();
        const dt = Math.max(now - lastPos.t, 16);
        item.vx = ((e.clientX - lastPos.x) / dt) * 14;
        item.vy = ((e.clientY - lastPos.y) / dt) * 14;
        item.vr = item.vx * 0.4;

        item.x = Math.max(0, Math.min(curX, pileWidth - item.def.width));
        item.y = curY;
        item.r += item.vr * 0.05;

        lastPos = { x: e.clientX, y: e.clientY, t: now };
        updateItemTransform(item);

        // Check proximity to other tools (pairing interaction)
        items.forEach(other => {
          if (other === item) return;
          const dist = Math.hypot((item.x + item.def.width/2) - (other.x + other.def.width/2),
                                  (item.y + item.def.height/2) - (other.y + other.def.height/2));
          if (dist < 85) {
            other.el.classList.add("paired");
            const pairKey1 = `${item.def.id}+${other.def.id}`;
            const pairKey2 = `${other.def.id}+${item.def.id}`;
            const pairStory = PAIRINGS[pairKey1] || PAIRINGS[pairKey2];
            if (pairStory) {
              avatarSpeak(pairStory, ["mouth-smile"], 3600);
            }
          } else {
            other.el.classList.remove("paired");
          }
        });

        // Check proximity to footer avatar
        const pileMeEl = document.querySelector(".pile-me");
        if (pileMeEl) {
          const mRect = pileMeEl.getBoundingClientRect();
          const distToFace = Math.hypot(e.clientX - (mRect.left + mRect.width / 2), e.clientY - (mRect.top + mRect.height / 2));
          if (distToFace < 90) {
            avatarSpeak(`careful, don't drop ${item.def.name} on me! that's production infra!`, ["brows-up", "mouth-o"], 2000);
          }
        }
      });

      const release = e => {
        if (!item.isHeld) return;
        item.isHeld = false;
        item.el.classList.remove("held");
        heldItem = null;

        // Remove pairing highlights
        items.forEach(other => other.el.classList.remove("paired"));
        clearPipelineHighlight();

        // Clamp velocities
        item.vx = Math.max(Math.min(item.vx, 25), -25);
        item.vy = Math.max(Math.min(item.vy, 25), -25);

        if (window.sound) window.sound.play("pop", { x: e.clientX });
      };

      item.el.addEventListener("pointerup", release);
      item.el.addEventListener("pointercancel", release);
    }

    // Physics animation loop
    function physicsLoop() {
      const floorY = pileHeight - 22;

      items.forEach(item => {
        if (item.isHeld || item.isSettled) return;

        item.vy += GRAVITY;
        item.vx *= FRICTION;
        item.vy *= FRICTION;
        item.vr *= 0.95;

        item.x += item.vx;
        item.y += item.vy;
        item.r += item.vr;

        const currentW = item.w || item.def.width;
        const currentH = item.h || item.def.height;

        // Floor collision
        const itemBottom = item.y + currentH;
        if (itemBottom >= floorY) {
          item.y = floorY - currentH;
          const impactSpeed = Math.abs(item.vy);

          if (impactSpeed > 1.8) {
            item.vy = -item.vy * BOUNCE;
            item.vx += (Math.random() - 0.5) * 1.5;
            if (window.sound && impactSpeed > 4) {
              window.sound.play("tick", { x: item.x + currentW / 2 });
            }
          } else {
            item.vy = 0;
            if (Math.abs(item.vx) < 0.3) {
              item.vx = 0;
              item.vr = 0;
              item.isSettled = true;
            }
          }
        }

        // Left / Right wall collision
        if (item.x < 0) {
          item.x = 0;
          item.vx = -item.vx * BOUNCE;
        } else if (item.x + currentW > pileWidth) {
          item.x = pileWidth - currentW;
          item.vx = -item.vx * BOUNCE;
        }

        updateItemTransform(item);
      });

      requestAnimationFrame(physicsLoop);
    }
    requestAnimationFrame(physicsLoop);

    // Tidy up button
    if (tidyBtn) {
      tidyBtn.addEventListener("click", () => {
        if (window.sound) window.sound.play("poof", { x: window.innerWidth / 2 });
        if (window.motion) window.motion.haptics.play("tap");

        clearPipelineHighlight();
        updateBasePositions(false);

        items.forEach((item) => {
          item.isHeld = false;
          item.vx = 0;
          item.vy = 0;
          item.vr = 0;
          item.isSettled = true;
          item.el.classList.remove("paired");

          item.el.style.transition = "transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)";
          item.x = item.baseX;
          item.y = item.baseY;
          item.r = item.baseR;
          updateItemTransform(item);

          setTimeout(() => {
            item.el.style.transition = "";
          }, 650);
        });

        avatarSpeak("all cloud-native infra tidied up. zero replication lag.", ["mouth-smile"], 2400);
      });
    }

    // Interactive pipeline nodes: clicking node pops sticker & triggers avatar story
    pipeNodes.forEach(node => {
      node.addEventListener("click", () => {
        const id = node.dataset.pipe;
        const matchingItem = items.find(it => it.def.pipeId === id);
        if (matchingItem) {
          highlightPipeline(matchingItem.def.pipeId, matchingItem.def.relations);
          matchingItem.isSettled = false;
          matchingItem.vy = -7.5;
          matchingItem.vr = (Math.random() - 0.5) * 8;
          requestAnimationFrame(physicsLoop);

          if (window.sound) window.sound.play("tick", { x: matchingItem.x });
          if (window.motion) window.motion.haptics.play("tap");

          const stories = matchingItem.def.stories || [];
          if (stories.length > 0) {
            const story = stories[matchingItem.storyIdx % stories.length];
            matchingItem.storyIdx++;
            avatarSpeak(story, ["brows-up"], 3400);
          }
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPile);
  } else {
    initPile();
  }
}();
