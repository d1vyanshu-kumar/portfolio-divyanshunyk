!function(){"use strict";
  const canvas = document.querySelector(".cover canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const countEl = document.querySelector("[data-stream-count]");
  const captionEl = document.querySelector("[data-stream-caption]");

  const MODES = [
    { title: "distributed log consensus", subtitle: "raft term replication", count: "01 / 03" },
    { title: "postgres cdc wal streaming", subtitle: "debezium replication stream", count: "02 / 03" },
    { title: "lsm-tree compaction engine", subtitle: "memtable to sstable flush", count: "03 / 03" }
  ];

  let currentMode = 0;
  let width = 0, height = 0, dpr = 1;
  let mouse = { x: -1000, y: -1000, active: false, speed: 0 };
  let lastMouse = { x: -1000, y: -1000, t: 0 };
  let animId = null;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.parentElement.clientWidth;
    height = canvas.parentElement.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    initNodes();
  }

  // Raft Nodes & Packets
  let nodes = [];
  let packets = [];
  let particles = [];

  function initNodes() {
    nodes = [];
    packets = [];
    particles = [];

    const isDark = document.documentElement.classList.contains("dark");
    const count = width < 500 ? 5 : 7;
    const centerX = width / 2;
    const centerY = height / 2;
    const radiusX = Math.min(width * 0.38, 260);
    const radiusY = Math.min(height * 0.32, 60);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      nodes.push({
        x: centerX + Math.cos(angle) * radiusX,
        y: centerY + Math.sin(angle) * radiusY,
        vx: 0,
        vy: 0,
        baseX: centerX + Math.cos(angle) * radiusX,
        baseY: centerY + Math.sin(angle) * radiusY,
        isLeader: i === 0,
        term: 24,
        id: `node-${i + 1}`,
        pulse: Math.random() * Math.PI,
        color: i === 0 ? "#eab308" : "#22c55e"
      });
    }

    // Background subtle grid particles
    for (let i = 0; i < 40; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.3,
        size: Math.random() * 1.5 + 0.8,
        alpha: Math.random() * 0.35 + 0.1
      });
    }
  }

  function spawnPacket(fromNode, toNode, type = "heartbeat") {
    packets.push({
      fromX: fromNode.x,
      fromY: fromNode.y,
      toX: toNode.x,
      toY: toNode.y,
      progress: 0,
      speed: 0.014 + Math.random() * 0.01,
      type,
      color: type === "heartbeat" ? "#38bdf8" : "#22c55e"
    });
  }

  let packetTimer = 0;
  function update() {
    packetTimer++;
    const isDark = document.documentElement.classList.contains("dark");
    const fgColor = isDark ? "#ededed" : "#0a0a0a";
    const lineColor = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)";
    const dotColor = isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.16)";

    ctx.clearRect(0, 0, width, height);

    // Subtle background particles
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height;
      if (p.y > height) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
    });

    if (currentMode === 0) {
      // ─── RAFT CONSENSUS ───
      const leader = nodes.find(n => n.isLeader) || nodes[0];

      // Spawn periodic heartbeats from leader
      if (packetTimer % 35 === 0 && leader) {
        nodes.forEach(n => {
          if (n !== leader) spawnPacket(leader, n, Math.random() > 0.4 ? "heartbeat" : "commit");
        });
      }

      // Draw cluster mesh interconnects
      ctx.lineWidth = 1;
      ctx.strokeStyle = lineColor;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }

      // Update and draw packets
      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        p.progress += p.speed;
        if (p.progress >= 1) {
          packets.splice(i, 1);
          continue;
        }
        const curX = p.fromX + (p.toX - p.fromX) * p.progress;
        const curY = p.fromY + (p.toY - p.fromY) * p.progress;

        ctx.beginPath();
        ctx.arc(curX, curY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }

      // Update and draw nodes
      nodes.forEach(n => {
        // Cursor proximity repel & ruffle
        const dx = n.x - mouse.x;
        const dy = n.y - mouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 90 && dist > 0) {
          const force = (1 - dist / 90) * 8;
          n.vx += (dx / dist) * force;
          n.vy += (dy / dist) * force;
        }

        // Spring back to base position
        n.vx += (n.baseX - n.x) * 0.08;
        n.vy += (n.baseY - n.y) * 0.08;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += n.vx;
        n.y += n.vy;

        n.pulse += 0.04;
        const halo = Math.sin(n.pulse) * 4 + 7;

        // Halo
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.isLeader ? 16 + halo * 0.4 : 10 + halo * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = n.isLeader ? "rgba(234, 179, 8, 0.12)" : "rgba(34, 197, 94, 0.1)";
        ctx.fill();

        // Node center
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.isLeader ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();

        // Node Label
        ctx.font = "10px 'Geist Mono', monospace";
        ctx.fillStyle = isDark ? "rgba(255, 255, 255, 0.6)" : "rgba(0, 0, 0, 0.6)";
        ctx.textAlign = "center";
        ctx.fillText(n.isLeader ? "LEADER [T:24]" : n.id, n.x, n.y + 19);
      });

    } else if (currentMode === 1) {
      // ─── POSTGRES CDC WAL STREAM ───
      const streamY = height * 0.5;
      const leftX = 40;
      const rightX = width - 40;

      // Draw WAL timeline lane
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftX, streamY);
      ctx.lineTo(rightX, streamY);
      ctx.stroke();

      // WAL Blocks floating across
      const blockCount = 8;
      const spacing = (rightX - leftX) / blockCount;
      const offset = (packetTimer * 1.2) % spacing;

      for (let i = -1; i <= blockCount; i++) {
        const bx = leftX + i * spacing + offset;
        const eventType = ["INSERT", "UPDATE", "COMMIT", "WAL_SEG"][Math.abs(i) % 4];
        const isCommit = eventType === "COMMIT";
        const bColor = isCommit ? "#22c55e" : eventType === "UPDATE" ? "#38bdf8" : "#f59e0b";

        // Vertical connector tick
        ctx.strokeStyle = bColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, streamY - 14);
        ctx.lineTo(bx, streamY + 14);
        ctx.stroke();

        ctx.fillStyle = isDark ? "#111" : "#fff";
        ctx.strokeStyle = bColor;
        ctx.strokeRect(bx - 32, streamY - 32, 64, 22);
        ctx.fillRect(bx - 32, streamY - 32, 64, 22);

        ctx.font = "9px 'Geist Mono', monospace";
        ctx.fillStyle = fgColor;
        ctx.textAlign = "center";
        ctx.fillText(eventType, bx, streamY - 17);
      }

      ctx.font = "11px 'Geist Mono', monospace";
      ctx.fillStyle = isDark ? "#888" : "#666";
      ctx.textAlign = "left";
      ctx.fillText("pg_wal / lsn: 0/1A49B28 -> debezium-engine -> kafka", leftX, height - 16);

    } else {
      // ─── LSM-TREE COMPACTION ───
      const midX = width / 2;
      const levels = [
        { name: "MemTable (SkipList)", count: 4, y: height * 0.28, color: "#38bdf8" },
        { name: "L0 SSTables", count: 6, y: height * 0.52, color: "#22c55e" },
        { name: "L1 Compaction", count: 8, y: height * 0.76, color: "#a855f7" }
      ];

      levels.forEach((lvl, lIdx) => {
        ctx.font = "10px 'Geist Mono', monospace";
        ctx.fillStyle = isDark ? "#888" : "#666";
        ctx.textAlign = "left";
        ctx.fillText(lvl.name, 30, lvl.y - 12);

        const cardW = Math.min((width - 80) / lvl.count, 70);
        for (let c = 0; c < lvl.count; c++) {
          const cx = 30 + c * (cardW + 10);
          const isCompacting = (packetTimer + c * 20) % 180 < 50 && lIdx > 0;

          ctx.fillStyle = isCompacting ? (isDark ? "rgba(168, 85, 247, 0.25)" : "rgba(168, 85, 247, 0.15)") : (isDark ? "#161616" : "#f5f5f3");
          ctx.strokeStyle = isCompacting ? "#a855f7" : lineColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, lvl.y, cardW, 26);
          ctx.fillRect(cx, lvl.y, cardW, 26);

          ctx.fillStyle = lvl.color;
          ctx.beginPath();
          ctx.arc(cx + 8, lvl.y + 13, 2.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = "8.5px 'Geist Mono', monospace";
          ctx.fillStyle = isDark ? "#aaa" : "#555";
          ctx.textAlign = "center";
          ctx.fillText(`SST #${c + 1}`, cx + cardW / 2 + 4, lvl.y + 16);
        }
      });
    }

    animId = requestAnimationFrame(update);
  }

  function nextMode() {
    currentMode = (currentMode + 1) % MODES.length;
    if (countEl) countEl.textContent = MODES[currentMode].count;
    if (captionEl) {
      captionEl.classList.add("swapping");
      setTimeout(() => {
        captionEl.textContent = MODES[currentMode].title;
        captionEl.classList.remove("swapping");
      }, 200);
    }
    if (window.sound) window.sound.play("reload", { x: width / 2 });
    initNodes();
    return true;
  }

  // Pointer interactions
  canvas.addEventListener("pointermove", e => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    const dt = now - lastMouse.t;

    if (dt > 16) {
      const dist = Math.hypot(x - lastMouse.x, y - lastMouse.y);
      mouse.speed = dist / dt;
      if (mouse.speed > 0.4 && window.sound) {
        window.sound.ruffle(Math.min(mouse.speed, 2), e.clientX);
      }
      lastMouse = { x, y, t: now };
    }
    mouse.x = x;
    mouse.y = y;
  });

  canvas.addEventListener("pointerleave", () => {
    mouse.x = -1000;
    mouse.y = -1000;
  });

  canvas.addEventListener("click", () => {
    nextMode();
  });

  window.addEventListener("resize", resize);
  resize();
  animId = requestAnimationFrame(update);

  window.streamCanvas = { next: nextMode, restart: () => { initNodes(); return true; } };
}();
