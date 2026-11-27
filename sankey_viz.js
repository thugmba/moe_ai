/* Pure-SVG Interactive School -> Academic Domain Sankey Visualizer */
(() => {
  const DOMAIN_COLORS = [
    "#4a154b", // Aubergine
    "#1264a3", // Link Blue
    "#007a5a", // Forest Green
    "#d97706", // Amber
    "#c23b22", // Rust Red
    "#7c3aed", // Violet
    "#0f766e", // Teal
    "#475569", // Slate
    "#94a3b8"  // Other / Muted
  ];

  const EXTRA_COLORS = [
    "#be185d", "#0369a1", "#15803d", "#b45309", "#9333ea", "#334155", "#64748b"
  ];

  const state = {
    minCount: 8,         // 10 (12 schools) | 9 (16) | 8 (19) | 7 (23)
    domainMode: "top8",  // "top8" | "all"
    pinnedType: null,    // "school" | "domain" | null
    pinnedKey: null,
    hoverType: null,
    hoverKey: null,
    hoverRibbon: null,   // { school, domain, rawDomains, count, schoolTotal }
    onSelectFilter: null
  };

  let container = null;
  let readoutEl = null;

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function isKo() {
    return document.documentElement.lang === "ko";
  }

  function buildGraph(projects, translateDomain) {
    // 1. Tally all schools
    const schoolTotals = new Map();
    for (const p of projects) {
      schoolTotals.set(p.school, (schoolTotals.get(p.school) || 0) + 1);
    }

    const schools = [...schoolTotals.entries()]
      .filter(([, cnt]) => cnt >= state.minCount)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    const schoolSet = new Set(schools.map(s => s[0]));
    const subProjects = projects.filter(p => schoolSet.has(p.school));

    // 2. Tally domains within selected schools
    const rawDomTotals = new Map();
    for (const p of subProjects) {
      rawDomTotals.set(p.domain, (rawDomTotals.get(p.domain) || 0) + 1);
    }

    const sortedRawDoms = [...rawDomTotals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const keepSet = state.domainMode === "all"
      ? new Set(sortedRawDoms.map(d => d[0]))
      : new Set(sortedRawDoms.slice(0, 8).map(d => d[0]));

    const OTHER_KEY = "__other__";
    const domTotals = new Map();
    const linkCounts = new Map(); // `${school}|||${domKey}` -> { school, domKey, count, rawDomains: Set }

    for (const p of subProjects) {
      const domKey = keepSet.has(p.domain) ? p.domain : OTHER_KEY;
      domTotals.set(domKey, (domTotals.get(domKey) || 0) + 1);

      const lk = `${p.school}|||${domKey}`;
      if (!linkCounts.has(lk)) {
        linkCounts.set(lk, { school: p.school, domKey, count: 0, rawDomains: new Set() });
      }
      const entry = linkCounts.get(lk);
      entry.count += 1;
      entry.rawDomains.add(p.domain);
    }

    const domains = [...domTotals.entries()].sort((a, b) => {
      if (a[0] === OTHER_KEY) return 1;
      if (b[0] === OTHER_KEY) return -1;
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    });

    const domainColorMap = new Map();
    const palette = [...DOMAIN_COLORS.slice(0, 8), ...EXTRA_COLORS];
    let cIdx = 0;
    for (const [dKey] of domains) {
      if (dKey === OTHER_KEY) {
        domainColorMap.set(dKey, "#94a3b8");
      } else {
        domainColorMap.set(dKey, palette[cIdx % palette.length]);
        cIdx += 1;
      }
    }

    const domainLabel = dKey => {
      if (dKey === OTHER_KEY) return isKo() ? "기타 학문" : "其他學門";
      return translateDomain ? translateDomain(dKey) : dKey;
    };

    return {
      schools,
      domains,
      subTotal: subProjects.length,
      links: [...linkCounts.values()],
      domainColorMap,
      domainLabel,
      OTHER_KEY
    };
  }

  function updateReadout(graph) {
    if (!readoutEl) return;
    const ko = isKo();

    if (state.hoverRibbon) {
      const r = state.hoverRibbon;
      const pct = ((r.count / r.schoolTotal) * 100).toFixed(1);
      readoutEl.innerHTML = ko
        ? `<strong>${esc(r.school)}</strong> → <strong>${esc(graph.domainLabel(r.domKey))}</strong>: <b>${r.count}건</b> (해당 대학 표본 ${r.schoolTotal}건 중 ${pct}%) · <em>클릭 시 검색 탭으로 이동</em>`
        : `<strong>${esc(r.school)}</strong> → <strong>${esc(graph.domainLabel(r.domKey))}</strong>：<b>${r.count} 件</b>（占該校樣本 ${r.schoolTotal} 件之 ${pct}%）· <em>點擊跳轉檢索</em>`;
      return;
    }

    const activeType = state.hoverType || state.pinnedType;
    const activeKey = state.hoverKey || state.pinnedKey;

    if (activeType === "school" && activeKey) {
      const schLinks = graph.links.filter(l => l.school === activeKey).sort((a, b) => b.count - a.count);
      const schTotal = schLinks.reduce((s, l) => s + l.count, 0);
      const summary = schLinks.slice(0, 4).map(l => `${graph.domainLabel(l.domKey)} ${l.count}`).join(" · ");
      readoutEl.innerHTML = ko
        ? `<strong>${esc(activeKey)}</strong> (${schTotal}건): ${esc(summary)}${schLinks.length > 4 ? " ..." : ""}`
        : `<strong>${esc(activeKey)}</strong>（${schTotal} 件）：${esc(summary)}${schLinks.length > 4 ? " ..." : ""}`;
      return;
    }

    if (activeType === "domain" && activeKey) {
      const domLinks = graph.links.filter(l => l.domKey === activeKey).sort((a, b) => b.count - a.count);
      const domTotal = domLinks.reduce((s, l) => s + l.count, 0);
      const summary = domLinks.slice(0, 4).map(l => `${l.school} ${l.count}`).join(" · ");
      readoutEl.innerHTML = ko
        ? `<strong>${esc(graph.domainLabel(activeKey))}</strong> (${domTotal}건): ${esc(summary)}${domLinks.length > 4 ? " ..." : ""}`
        : `<strong>${esc(graph.domainLabel(activeKey))}</strong>（${domTotal} 件）：${esc(summary)}${domLinks.length > 4 ? " ..." : ""}`;
      return;
    }

    const pct = ((graph.subTotal / (window.TPR_PROJECTS || []).length) * 100).toFixed(1);
    readoutEl.innerHTML = ko
      ? `표시 중: <strong>${graph.schools.length}개 대학</strong> (${graph.subTotal}건, 전체의 ${pct}%) · 학교나 학문 막대에 마우스를 올리거나 클릭하면 흐름이 강조됩니다.`
      : `目前顯示：<strong>${graph.schools.length} 所校院</strong>（共 ${graph.subTotal} 件，占全體 ${pct}%）· 游標停駐或點擊學校／學門可高亮流向，點擊連線可直接檢索。`;
  }

  function applyHighlightClasses(svg, graph) {
    const activeType = state.hoverType || state.pinnedType;
    const activeKey = state.hoverKey || state.pinnedKey;
    const hr = state.hoverRibbon;

    svg.querySelectorAll("[data-ribbon-school]").forEach(path => {
      const s = path.dataset.ribbonSchool;
      const d = path.dataset.ribbonDomain;
      let mode = "idle";
      if (hr) {
        mode = (hr.school === s && hr.domKey === d) ? "active" : "dim";
      } else if (activeType === "school" && activeKey) {
        mode = s === activeKey ? "active" : "dim";
      } else if (activeType === "domain" && activeKey) {
        mode = d === activeKey ? "active" : "dim";
      }
      path.classList.toggle("is-active", mode === "active");
      path.classList.toggle("is-dim", mode === "dim");
    });

    svg.querySelectorAll("[data-node-type]").forEach(node => {
      const nt = node.dataset.nodeType;
      const nk = node.dataset.nodeKey;
      const isPinned = state.pinnedType === nt && state.pinnedKey === nk;
      node.classList.toggle("is-pinned", isPinned);
    });

    updateReadout(graph);
  }

  function render(translateDomain) {
    if (!container) return;
    const projects = window.TPR_PROJECTS || [];
    if (!projects.length) return;

    const graph = buildGraph(projects, translateDomain);
    const W = 960;
    const leftX = 188;
    const rightX = 724;
    const nodeW = 14;
    const padTop = 18;
    const padBottom = 18;
    const gapL = 7;
    const gapR = 10;

    const maxNodes = Math.max(graph.schools.length, graph.domains.length);
    const H = Math.max(520, maxNodes * 24 + 50);
    const usableL = H - padTop - padBottom - gapL * Math.max(0, graph.schools.length - 1);
    const usableR = H - padTop - padBottom - gapR * Math.max(0, graph.domains.length - 1);
    const pxPerUnit = Math.min(usableL, usableR) / Math.max(1, graph.subTotal);

    // Center both columns vertically based on their actual total height
    const totalHeightL = graph.subTotal * pxPerUnit + gapL * Math.max(0, graph.schools.length - 1);
    const totalHeightR = graph.subTotal * pxPerUnit + gapR * Math.max(0, graph.domains.length - 1);

    let curYL = (H - totalHeightL) / 2;
    const leftMap = new Map();
    const schoolOrder = new Map();
    graph.schools.forEach(([name, count], idx) => {
      const h = Math.max(4, count * pxPerUnit);
      leftMap.set(name, { name, count, y: curYL, h, offset: 0 });
      schoolOrder.set(name, idx);
      curYL += h + gapL;
    });

    let curYR = (H - totalHeightR) / 2;
    const rightMap = new Map();
    const domOrder = new Map();
    graph.domains.forEach(([key, count], idx) => {
      const h = Math.max(4, count * pxPerUnit);
      rightMap.set(key, { key, count, y: curYR, h, offset: 0 });
      domOrder.set(key, idx);
      curYR += h + gapR;
    });

    // Sort links to minimize crossings:
    // Compute left offsets in target domain order, and right offsets in source school order.
    const bySchool = [...graph.links].sort((a, b) =>
      (schoolOrder.get(a.school) - schoolOrder.get(b.school)) ||
      (domOrder.get(a.domKey) - domOrder.get(b.domKey))
    );
    for (const l of bySchool) {
      const src = leftMap.get(l.school);
      const thick = l.count * pxPerUnit;
      l.sy0 = src.y + src.offset;
      l.sy1 = l.sy0 + thick;
      src.offset += thick;
    }

    const byDomain = [...graph.links].sort((a, b) =>
      (domOrder.get(a.domKey) - domOrder.get(b.domKey)) ||
      (schoolOrder.get(a.school) - schoolOrder.get(b.school))
    );
    for (const l of byDomain) {
      const dst = rightMap.get(l.domKey);
      const thick = l.count * pxPerUnit;
      l.ty0 = dst.y + dst.offset;
      l.ty1 = l.ty0 + thick;
      dst.offset += thick;
    }

    const x0 = leftX + nodeW;
    const x1 = rightX;
    const cx0 = x0 + (x1 - x0) * 0.45;
    const cx1 = x1 - (x1 - x0) * 0.45;

    const ribbonsSvg = bySchool.map(l => {
      const col = graph.domainColorMap.get(l.domKey) || "#4a154b";
      const dPath = `M ${x0},${l.sy0.toFixed(2)} C ${cx0.toFixed(2)},${l.sy0.toFixed(2)} ${cx1.toFixed(2)},${l.ty0.toFixed(2)} ${x1},${l.ty0.toFixed(2)} L ${x1},${l.ty1.toFixed(2)} C ${cx1.toFixed(2)},${l.ty1.toFixed(2)} ${cx0.toFixed(2)},${l.sy1.toFixed(2)} ${x0},${l.sy1.toFixed(2)} Z`;
      return `<path class="sankey-ribbon" d="${dPath}" fill="${col}" data-ribbon-school="${esc(l.school)}" data-ribbon-domain="${esc(l.domKey)}" data-ribbon-count="${l.count}"></path>`;
    }).join("");

    const leftNodesSvg = graph.schools.map(([name, count]) => {
      const n = leftMap.get(name);
      const labelY = n.y + n.h / 2;
      return `
        <g class="sankey-node" data-node-type="school" data-node-key="${esc(name)}">
          <rect x="${leftX}" y="${n.y.toFixed(2)}" width="${nodeW}" height="${n.h.toFixed(2)}" rx="3" fill="#4a154b"></rect>
          <text x="${leftX - 8}" y="${labelY.toFixed(2)}" text-anchor="end" dominant-baseline="central" class="sankey-label">${esc(name)} (${count})</text>
        </g>
      `;
    }).join("");

    const rightNodesSvg = graph.domains.map(([key, count]) => {
      const n = rightMap.get(key);
      const col = graph.domainColorMap.get(key) || "#4a154b";
      const labelY = n.y + n.h / 2;
      return `
        <g class="sankey-node" data-node-type="domain" data-node-key="${esc(key)}">
          <rect x="${rightX}" y="${n.y.toFixed(2)}" width="${nodeW}" height="${n.h.toFixed(2)}" rx="3" fill="${col}"></rect>
          <text x="${rightX + nodeW + 8}" y="${labelY.toFixed(2)}" text-anchor="start" dominant-baseline="central" class="sankey-label">${esc(graph.domainLabel(key))} (${count})</text>
        </g>
      `;
    }).join("");

    container.innerHTML = `
      <svg class="sankey-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="School to Academic Domain Sankey Diagram">
        <g class="sankey-ribbons">${ribbonsSvg}</g>
        <g class="sankey-nodes-left">${leftNodesSvg}</g>
        <g class="sankey-nodes-right">${rightNodesSvg}</g>
      </svg>
    `;

    const svg = container.querySelector("svg");

    svg.querySelectorAll("[data-ribbon-school]").forEach(path => {
      const school = path.dataset.ribbonSchool;
      const domKey = path.dataset.ribbonDomain;
      const count = Number(path.dataset.ribbonCount);
      const schoolTotal = leftMap.get(school)?.count || count;

      path.addEventListener("mouseenter", () => {
        state.hoverRibbon = { school, domKey, count, schoolTotal };
        applyHighlightClasses(svg, graph);
      });
      path.addEventListener("mouseleave", () => {
        state.hoverRibbon = null;
        applyHighlightClasses(svg, graph);
      });
      path.addEventListener("click", () => {
        if (typeof state.onSelectFilter === "function") {
          state.onSelectFilter(school, domKey === graph.OTHER_KEY ? null : domKey);
        }
      });
    });

    svg.querySelectorAll("[data-node-type]").forEach(node => {
      const nt = node.dataset.nodeType;
      const nk = node.dataset.nodeKey;

      node.addEventListener("mouseenter", () => {
        state.hoverType = nt;
        state.hoverKey = nk;
        applyHighlightClasses(svg, graph);
      });
      node.addEventListener("mouseleave", () => {
        state.hoverType = null;
        state.hoverKey = null;
        applyHighlightClasses(svg, graph);
      });
      node.addEventListener("click", () => {
        if (state.pinnedType === nt && state.pinnedKey === nk) {
          state.pinnedType = null;
          state.pinnedKey = null;
        } else {
          state.pinnedType = nt;
          state.pinnedKey = nk;
        }
        applyHighlightClasses(svg, graph);
      });
    });

    applyHighlightClasses(svg, graph);
  }

  window.SankeyViz = {
    init(wrapEl, rEl, onSelectFilter) {
      container = wrapEl;
      readoutEl = rEl;
      state.onSelectFilter = onSelectFilter;
    },
    setOptions({ minCount, domainMode }) {
      if (minCount !== undefined) state.minCount = Number(minCount);
      if (domainMode !== undefined) state.domainMode = domainMode;
      state.pinnedType = null;
      state.pinnedKey = null;
      state.hoverRibbon = null;
    },
    clearPin(translateDomain) {
      state.pinnedType = null;
      state.pinnedKey = null;
      render(translateDomain);
    },
    render
  };
})();
