/* Lightweight Interactive 3D/2D PCA Topic Cluster Canvas Visualizer */
(() => {
  const COLORS = [
    "#4a154b",
    "#1264a3",
    "#007a5a",
    "#d97706",
    "#c23b22",
    "#7c3aed",
    "#0f766e",
    "#64748b"
  ];

  const state = {
    mode: "3d", // "3d" | "xy" | "xz"
    rotX: 0.42,
    rotY: -0.62,
    zoom: 1.0,
    activeCluster: "all", // "all" or 0..7
    hoveredId: null,
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    projected: [] // { id, sx, sy, r, depth, cluster, color }
  };

  let canvas = null;
  let tooltip = null;
  let projectMap = new Map();
  let normPoints = [];

  function initData() {
    const topics = window.TPR_TOPICS;
    const projects = window.TPR_PROJECTS || [];
    if (!topics || !topics.points) return false;

    projectMap = new Map(projects.map(p => [p.id, p]));
    const pts = topics.points;
    let maxAbs = 0.001;
    for (const p of pts) {
      for (const v of p.xyz) {
        if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
      }
    }
    normPoints = pts.map(p => ({
      id: p.id,
      cluster: p.cluster,
      x: p.xyz[0] / maxAbs,
      y: p.xyz[1] / maxAbs,
      z: p.xyz[2] / maxAbs
    }));
    return true;
  }

  function projectPoint(x, y, z, w, h) {
    const scale = Math.min(w, h) * 0.37 * state.zoom;
    if (state.mode === "xy") {
      return { sx: w / 2 + x * scale, sy: h / 2 - y * scale, depth: z };
    }
    if (state.mode === "xz") {
      return { sx: w / 2 + x * scale, sy: h / 2 - z * scale, depth: y };
    }
    const cosY = Math.cos(state.rotY);
    const sinY = Math.sin(state.rotY);
    const cosX = Math.cos(state.rotX);
    const sinX = Math.sin(state.rotX);

    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const persp = 3.2 / (3.2 - z2 * 0.85);
    return {
      sx: w / 2 + x1 * scale * persp,
      sy: h / 2 - y2 * scale * persp,
      depth: z2
    };
  }

  function draw() {
    if (!canvas || !normPoints.length) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = rect.width;
    const h = rect.height;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Draw subtle coordinate axes
    const origin = projectPoint(0, 0, 0, w, h);
    const axes = [
      { vec: [1.05, 0, 0], label: "PC1" },
      { vec: [0, 1.05, 0], label: "PC2" },
      { vec: [0, 0, 1.05], label: "PC3" }
    ];
    ctx.font = "600 11px 'DM Mono', monospace";
    for (const ax of axes) {
      if (state.mode === "xy" && ax.label === "PC3") continue;
      if (state.mode === "xz" && ax.label === "PC2") continue;
      const pPos = projectPoint(ax.vec[0], ax.vec[1], ax.vec[2], w, h);
      const pNeg = projectPoint(-ax.vec[0], -ax.vec[1], -ax.vec[2], w, h);
      ctx.beginPath();
      ctx.moveTo(pNeg.sx, pNeg.sy);
      ctx.lineTo(pPos.sx, pPos.sy);
      ctx.strokeStyle = "rgba(97, 96, 97, 0.20)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "rgba(97, 96, 97, 0.78)";
      ctx.fillText(ax.label, pPos.sx + 5, pPos.sy + 3);
    }
    void origin;

    // Project and depth-sort points
    const proj = normPoints.map(pt => {
      const p = projectPoint(pt.x, pt.y, pt.z, w, h);
      const isActive = state.activeCluster === "all" || state.activeCluster === pt.cluster;
      const isHovered = state.hoveredId === pt.id;
      const depthBoost = state.mode === "3d" ? (p.depth + 1.2) * 0.9 : 1;
      const r = isHovered ? 7.5 : (isActive ? Math.max(3.6, 3.8 + depthBoost) : 2.8);
      return {
        id: pt.id,
        cluster: pt.cluster,
        sx: p.sx,
        sy: p.sy,
        depth: p.depth,
        r,
        isActive,
        isHovered,
        color: COLORS[pt.cluster % COLORS.length]
      };
    });

    proj.sort((a, b) => a.depth - b.depth);
    state.projected = proj;

    for (const pt of proj) {
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2);
      ctx.globalAlpha = pt.isHovered ? 1 : (pt.isActive ? 0.85 : 0.14);
      ctx.fillStyle = pt.color;
      ctx.fill();
      if (pt.isHovered || (state.activeCluster !== "all" && pt.isActive)) {
        ctx.lineWidth = pt.isHovered ? 2.2 : 1;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function findHit(clientX, clientY) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // Search top-most first (reverse depth order)
    for (let i = state.projected.length - 1; i >= 0; i--) {
      const pt = state.projected[i];
      const dx = pt.sx - x;
      const dy = pt.sy - y;
      const hitRadius = pt.isActive ? 10 : 6;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        return { pt, x, y, w: rect.width, h: rect.height };
      }
    }
    return null;
  }

  function updateTooltip(hit) {
    if (!tooltip) return;
    if (!hit) {
      tooltip.hidden = true;
      return;
    }
    const rec = projectMap.get(hit.pt.id);
    if (!rec) {
      tooltip.hidden = true;
      return;
    }
    const isKo = document.documentElement.lang === "ko";
    const clLabel = isKo ? `군집 ${hit.pt.cluster + 1}` : `群集 ${hit.pt.cluster + 1}`;
    const titleText = isKo && rec.nameKo ? rec.nameKo : rec.name;
    const subText = isKo && rec.nameKo ? `<div style="font-size:0.75rem; color:#94a3b8; font-weight:normal; margin-top:2px; line-height:1.2;">${escapeHtml(rec.name)}</div>` : "";
    tooltip.innerHTML = `<strong>${escapeHtml(titleText)}</strong>${subText}<span>${escapeHtml(rec.school)} · ${rec.y} · ${clLabel}</span>`;
    tooltip.hidden = false;

    const left = Math.min(Math.max(10, hit.x + 14), Math.max(10, hit.w - 290));
    const top = Math.min(Math.max(10, hit.y - 14), Math.max(10, hit.h - 85));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function bindEvents() {
    if (!canvas || canvas.dataset.bound === "1") return;
    canvas.dataset.bound = "1";

    canvas.addEventListener("pointerdown", e => {
      state.dragging = true;
      state.dragMoved = false;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", e => {
      if (state.dragging) {
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) state.dragMoved = true;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        if (state.mode === "3d") {
          state.rotY += dx * 0.008;
          state.rotX = Math.max(-1.45, Math.min(1.45, state.rotX + dy * 0.008));
          draw();
        }
        return;
      }
      const hit = findHit(e.clientX, e.clientY);
      const nextId = hit ? hit.pt.id : null;
      canvas.style.cursor = hit ? "pointer" : "grab";
      updateTooltip(hit);
      if (nextId !== state.hoveredId) {
        state.hoveredId = nextId;
        draw();
      }
    });

    canvas.addEventListener("pointerup", e => {
      const wasClick = state.dragging && !state.dragMoved;
      state.dragging = false;
      if (wasClick) {
        const hit = findHit(e.clientX, e.clientY);
        if (hit && typeof window.openModal === "function") {
          window.openModal(hit.pt.id);
        }
      }
    });

    canvas.addEventListener("pointerleave", () => {
      state.dragging = false;
      state.hoveredId = null;
      if (tooltip) tooltip.hidden = true;
      draw();
    });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      state.zoom = Math.max(0.65, Math.min(2.6, state.zoom * factor));
      draw();
    }, { passive: false });

    window.addEventListener("resize", () => requestAnimationFrame(draw));
  }

  window.TopicViz = {
    COLORS,
    init() {
      canvas = document.getElementById("topicCanvas");
      tooltip = document.getElementById("topicTooltip");
      if (!initData()) return;
      bindEvents();
      draw();
    },
    redraw() {
      requestAnimationFrame(draw);
    },
    setMode(mode) {
      state.mode = mode;
      draw();
    },
    zoom(factor) {
      state.zoom = Math.max(0.65, Math.min(2.6, state.zoom * factor));
      draw();
    },
    reset() {
      state.mode = "3d";
      state.rotX = 0.42;
      state.rotY = -0.62;
      state.zoom = 1.0;
      draw();
    },
    setCluster(clusterId) {
      state.activeCluster = clusterId;
      draw();
    },
    getActiveCluster() {
      return state.activeCluster;
    }
  };
})();
