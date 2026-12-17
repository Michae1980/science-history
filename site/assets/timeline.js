(function () {
  "use strict";
  let ctx = null;

  function init(nextCtx) {
    ctx = nextCtx;
  }

  function ensureCtx() {
    if (!ctx) throw new Error("SCIHIST_TIMELINE not initialized");
    return ctx;
  }

  let lastTimelineBaseW = 1820;

  function renderTimelineApi(nodes, edges) {
    const {
      ERA_MAP, IMPACT_MAP, KIND_MAP, NODE_MAP, REGION_MAP, REL_MAP, TAX,
      escapeHtml, fmtYearTickLoc, getClusterKeyForNode, getEffectiveTier,
      getEraTitleForDisc, isMobileLayout, locDiscLabel, locEraRange,
      locImpactLabel, locKindLabel, locShortYear, locSubTitle, locSummary,
      locTitle, renderEraRibbon, renderFilters, renderHeaderStats, renderMain,
      selectNode, shortEraLabel, state, syncUrl, t,
    } = ensureCtx();

    // Inner helpers bound to current ctx
    function _setLastBaseW(v) { lastTimelineBaseW = v; }

      function hideTlHoverCard() {
        const card = document.getElementById("tlHoverCard");
        if (card) card.classList.remove("open");
      }

      function showTlHoverCard(node, ev) {
        if (isMobileLayout()) return;
        const card = document.getElementById("tlHoverCard");
        if (!card || !node) return;
        const kind = KIND_MAP.get(node.node_kind);
        const tierLabel = node.importance_tier === 1 ? t("tier1") : node.importance_tier === 2 ? t("tier2") : t("tier3");
        card.innerHTML = `
          <div class="tl-hover-meta">
            <span>${escapeHtml(locShortYear(node))} · ${escapeHtml(locKindLabel(kind) || node.node_kind)}</span>
            <span style="color:var(--primary);font-weight:600;">${escapeHtml(tierLabel)} · ${node.degree} ${escapeHtml(t("linksWord"))}</span>
          </div>
          <div class="tl-hover-title">${escapeHtml(locTitle(node))}</div>
          <div class="tl-hover-en">${escapeHtml(locSubTitle(node))}</div>
          <div class="tl-hover-summary">${escapeHtml(locSummary(node))}</div>
        `;
        positionTlHoverCard(ev);
        card.classList.add("open");
      }

      function positionTlHoverCard(ev) {
        const card = document.getElementById("tlHoverCard");
        if (!card || !ev) return;
        const pad = 14;
        const w = 296;
        const h = 156;
        let x = ev.clientX + 16;
        let y = ev.clientY + 14;
        if (x + w + pad > window.innerWidth) x = Math.max(pad, ev.clientX - w - 16);
        if (y + h + pad > window.innerHeight) y = Math.max(pad, ev.clientY - h - 12);
        card.style.left = x + "px";
        card.style.top = y + "px";
      }

      function syncMinimapBrush() {
        const mm = document.getElementById("timelineMinimap");
        const host = document.getElementById("canvasHost");
        const brush = mm?.querySelector(".minimap-brush");
        if (!mm || !host || !brush || mm._dragging) return;
        const mmW = mm.clientWidth || 1;
        const sw = Math.max(host.clientWidth, host.scrollWidth || 1);
        const cw = Math.max(1, host.clientWidth || 1);
        const leftPx = (host.scrollLeft / sw) * mmW;
        const widthPx = Math.max(18, Math.min(mmW, (cw / sw) * mmW));
        brush.style.left = Math.min(mmW - widthPx, Math.max(0, leftPx)) + "px";
        brush.style.width = widthPx + "px";
      }

      function wireMinimapHostScroll() {
        const host = document.getElementById("canvasHost");
        if (!host || host._mmScrollWired) return;
        host._mmScrollWired = true;
        let raf = null;
        host.addEventListener("scroll", () => {
          hideTlHoverCard();
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = null;
            syncMinimapBrush();
          });
        });
      }

      function renderTimelineMinimap(allFilteredNodes, isPanorama, segList, yearToGlobalRatio) {
        const mm = document.getElementById("timelineMinimap");
        const host = document.getElementById("canvasHost");
        if (!mm || !host) return;
        if (state.mainView !== "timeline" || isMobileLayout() || !allFilteredNodes.length) {
          mm.classList.remove("active");
          mm.innerHTML = "";
          return;
        }
        mm.classList.add("active");
        wireMinimapHostScroll();

        const bins = 72;
        const counts = new Array(bins).fill(0);
        const physCounts = new Array(bins).fill(0);
        const chemCounts = new Array(bins).fill(0);
        allFilteredNodes.forEach((n) => {
          const r = Math.max(0, Math.min(0.9999, yearToGlobalRatio(n.era_id, n.year)));
          const b = Math.min(bins - 1, Math.floor(r * bins));
          counts[b] += 1;
          if (n.primary_discipline === "chemistry") chemCounts[b] += 1;
          else physCounts[b] += 1;
        });
        const maxC = Math.max(1, ...counts);

        const barW = 100 / bins;
        const barsSvg = counts
          .map((c, idx) => {
            if (!c) return "";
            const totalPct = Math.max(10, Math.round((c / maxC) * 78));
            const chemPct = Math.round((chemCounts[idx] / c) * totalPct);
            const physPct = totalPct - chemPct;
            const x = (idx * barW + barW * 0.14).toFixed(2);
            const bw = (barW * 0.72).toFixed(2);
            const pY = 100 - totalPct;
            const cY = 100 - chemPct;
            return (
              (physPct > 0
                ? `<rect x="${x}%" y="${pY}%" width="${bw}%" height="${physPct}%" fill="#1d4ed8" opacity="0.28" rx="1"/>`
                : "") +
              (chemPct > 0
                ? `<rect x="${x}%" y="${cY}%" width="${bw}%" height="${chemPct}%" fill="#0d9488" opacity="0.34" rx="1"/>`
                : "")
            );
          })
          .join("");

        let eraLinesSvg = "";
        if (isPanorama && segList.length > 1) {
          const totalW = segList.reduce((acc, s) => acc + s.w, 0) || 1;
          eraLinesSvg = segList
            .map((s) => {
              const xPct = ((s.x / totalW) * 100).toFixed(2);
              const lbl = escapeHtml(shortEraLabel(s.era, state.disciplineId));
              return (
                (s.x > 0 ? `<line x1="${xPct}%" y1="0" x2="${xPct}%" y2="100%" stroke="currentColor" stroke-opacity="0.16" stroke-width="1"/>` : "") +
                `<text x="${(Number(xPct) + 0.6).toFixed(2)}%" y="12" font-size="9" fill="currentColor" opacity="0.55">${lbl}</text>`
              );
            })
            .join("");
        }

        mm.innerHTML = `
          <svg class="minimap-svg" preserveAspectRatio="none">${eraLinesSvg}${barsSvg}</svg>
          <div class="minimap-brush" title="拖拽平移视角 · 拖拽左右边缘调整时间轴缩放 · 双击适应视口">
            <div class="minimap-handle-l"></div>
            <div class="minimap-handle-r"></div>
          </div>
        `;
        syncMinimapBrush();

        if (!mm._wired) {
          mm._wired = true;
          mm.addEventListener("dblclick", () => {
            const avail = Math.max(760, host.clientWidth - 126);
            state.timelineZoom = Math.max(0.35, Math.min(2.2, +(avail / Math.max(400, lastTimelineBaseW)).toFixed(2)));
            renderMain();
          });

          mm.addEventListener("pointerdown", (ev) => {
            const brush = mm.querySelector(".minimap-brush");
            if (!brush) return;
            const rect = mm.getBoundingClientRect();
            const mmW = Math.max(1, rect.width);
            const sw = Math.max(host.clientWidth, host.scrollWidth || 1);
            const bLeft = brush.offsetLeft;
            const bWidth = brush.offsetWidth;
            const isLeftHandle = ev.target.classList.contains("minimap-handle-l");
            const isRightHandle = ev.target.classList.contains("minimap-handle-r");
            const isBrush = ev.target === brush || isLeftHandle || isRightHandle;

            if (!isBrush) {
              const clickX = ev.clientX - rect.left;
              const targetLeftPx = Math.max(0, Math.min(mmW - bWidth, clickX - bWidth / 2));
              host.scrollLeft = (targetLeftPx / mmW) * sw;
              syncMinimapBrush();
              return;
            }

            ev.preventDefault();
            mm._dragging = true;
            const startX = ev.clientX;
            const startLeft = bLeft;
            const startWidth = bWidth;
            const mode = isLeftHandle ? "left" : isRightHandle ? "right" : "move";
            const oldViewFrac = Math.max(0.05, Math.min(1, host.clientWidth / sw));

            function onMove(mv) {
              const dx = mv.clientX - startX;
              if (mode === "move") {
                const nl = Math.max(0, Math.min(mmW - startWidth, startLeft + dx));
                brush.style.left = nl + "px";
                host.scrollLeft = (nl / mmW) * sw;
              } else if (mode === "left") {
                const maxLeft = startLeft + startWidth - 18;
                const nl = Math.max(0, Math.min(maxLeft, startLeft + dx));
                const nw = startWidth + (startLeft - nl);
                brush.style.left = nl + "px";
                brush.style.width = nw + "px";
              } else {
                const nw = Math.max(18, Math.min(mmW - startLeft, startWidth + dx));
                brush.style.width = nw + "px";
              }
            }

            function onUp() {
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
              mm._dragging = false;
              if (mode === "left" || mode === "right") {
                const finalLeft = brush.offsetLeft;
                const finalW = Math.max(18, brush.offsetWidth);
                const newFrac = Math.max(0.04, Math.min(1, finalW / mmW));
                const ratio = oldViewFrac / newFrac;
                if (Number.isFinite(ratio) && ratio > 0) {
                  const targetZoom = Math.max(0.35, Math.min(2.6, +(state.timelineZoom * ratio).toFixed(2)));
                  const targetLeftFrac = Math.max(0, Math.min(1, finalLeft / mmW));
                  state.timelineZoom = targetZoom;
                  renderMain();
                  const newSw = Math.max(host.clientWidth, host.scrollWidth || 1);
                  host.scrollLeft = targetLeftFrac * newSw;
                  syncMinimapBrush();
                }
              } else {
                syncMinimapBrush();
              }
            }

            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
          });
        }
      }

      function renderTimeline(nodes, edges) {
        const host = document.getElementById("canvasHost");
        hideTlHoverCard();
        if (!nodes.length) {
          host.innerHTML = '<div class="empty-state">当前筛选条件下没有匹配的实体，请放宽筛选条件。</div>';
          renderTimelineMinimap([], false, [], () => 0);
          return;
        }

        const isPanorama = state.eraId === "all";
        const activeEras = TAX.eras.filter((e) => e.status === "active").sort((a, b) => a.order - b.order);
        const effTier = getEffectiveTier(nodes);
        const isCompact = !(effTier === 3 && state.timelineZoom >= 1.25);

        const byChrono = (a, b) =>
          ((ERA_MAP.get(a.era_id)?.order || 0) - (ERA_MAP.get(b.era_id)?.order || 0)) || a.year - b.year;

        function renderThumbHtml(node) {
          if (!node.thumb) return "";
          if (node.node_kind === "scientist" && node.thumb.type === "portrait") {
            return `<img class="tl-thumb-portrait" src="${escapeHtml(node.thumb.src)}" alt="${escapeHtml(node.title)}" loading="lazy" />`;
          }
          if (node.thumb.type === "diagram") {
            return `<img class="tl-thumb-diagram" src="${escapeHtml(node.thumb.src)}" alt="${escapeHtml(node.title)}" loading="lazy" />`;
          }
          return `<img class="tl-thumb-cover" src="${escapeHtml(node.thumb.src)}" alt="${escapeHtml(node.title)}" loading="lazy" />`;
        }

        if (isMobileLayout()) {
          renderTimelineMinimap([], false, [], () => 0);
          const allChrono = [...nodes].sort(byChrono);
          const primaryCount = allChrono.filter((n) => KIND_MAP.get(n.node_kind)?.tier === "primary").length;
          const suppCount = allChrono.length - primaryCount;
          const mobilePool = state.showSupplementaryLanes
            ? allChrono
            : allChrono.filter((n) => KIND_MAP.get(n.node_kind)?.tier === "primary");

          const groups = new Map();
          const foldedByEra = new Map();
          mobilePool.forEach((n) => {
            if (!groups.has(n.era_id)) groups.set(n.era_id, []);
            const showIt =
              (n.importance_tier || 3) <= effTier ||
              n.id === state.selectedId ||
              state.mobileExpandedEras.has(n.era_id);
            if (showIt) {
              groups.get(n.era_id).push(n);
            } else {
              foldedByEra.set(n.era_id, (foldedByEra.get(n.era_id) || 0) + 1);
            }
          });

          const dLabelMap = { 1: "主干", 2: "核心", 3: "全部" };
          const dBtns = [1, 2, 3]
            .map(
              (t) =>
                `<button class="density-btn ${effTier === t ? "active" : ""}" data-mob-density="${t}">${dLabelMap[t]}</button>`
            )
            .join("");

          const suppToggleHtml = `<div class="mobile-tl-toprow">
            <div class="density-group">${dBtns}</div>
            ${
              suppCount > 0
                ? `<button class="btn btn-xs ${state.showSupplementaryLanes ? "active-pill" : ""}" id="mobileToggleSupp">
                    ${state.showSupplementaryLanes ? `收起补充 (${suppCount})` : `展开事件与影响 (+${suppCount})`}
                  </button>`
                : ""
            }
          </div>`;

          let mobShown = 0;
          const feedGroupsHtml = activeEras
            .filter((era) => groups.has(era.id) || foldedByEra.has(era.id))
            .map((era) => {
              const list = groups.get(era.id) || [];
              mobShown += list.length;
              const folded = foldedByEra.get(era.id) || 0;
              const eraTitle = getEraTitleForDisc(era, state.disciplineId);
              const cards = list
                .map((node) => {
                  const kind = KIND_MAP.get(node.node_kind);
                  const isPrimary = kind.tier === "primary";
                  const thumbHtml = isPrimary ? renderThumbHtml(node) : "";
                  const regionTag = node.region !== "western" ? ` · ${REGION_MAP.get(node.region)?.label || node.region}` : "";
                  const dots = node.impact_domains.length
                    ? `<span class="tl-impact-dots">${node.impact_domains
                        .slice(0, 4)
                        .map((did) => `<span class="tl-impact-dot" style="background:${IMPACT_MAP.get(did)?.color || "#64748b"}"></span>`)
                        .join("")}</span>`
                    : "";
                  return `<article class="mobile-tl-card ${isPrimary ? "" : "tier-supplementary"} ${node.id === state.selectedId ? "selected" : ""}" data-nid="${node.id}" style="border-left-color:${kind.color};">
                    ${thumbHtml}
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11px;color:var(--text-faint);">
                        <span>${escapeHtml(node.year_display.split("（")[0])} · ${escapeHtml(kind.label)}${escapeHtml(regionTag)}</span>
                        ${dots}
                      </div>
                      <div style="font-weight:700;font-size:14px;color:var(--text);margin-top:2px;">${escapeHtml(locTitle(node))}</div>
                      <div style="font-size:11.5px;color:var(--text-faint);">${escapeHtml(locSubTitle(node))}</div>
                      <div class="mobile-tl-summary">${escapeHtml(locSummary(node))}</div>
                    </div>
                  </article>`;
                })
                .join("");
              const expandBtn = folded > 0
                ? `<button class="btn btn-xs mobile-era-expand" data-expand-era="${era.id}">+ 展开本时代其余 ${folded} 项</button>`
                : "";
              return `<section>
                <div class="mobile-era-header">
                  <span>${escapeHtml(eraTitle)}</span>
                  <span class="mobile-era-range">${escapeHtml(era.range_label)} · ${list.length}${folded ? "/" + (list.length + folded) : ""} 项</span>
                </div>
                <div class="mobile-tl-spine">${cards}${expandBtn}</div>
              </section>`;
            })
            .join("");

          const countEl = document.getElementById("navCountTag");
          if (countEl) {
            countEl.textContent = mobShown < nodes.length ? `${mobShown} / ${nodes.length} 项` : `${nodes.length} 项`;
          }

          host.innerHTML = `<div class="mobile-tl-feed">${suppToggleHtml}${feedGroupsHtml || '<div class="empty-state">当前筛选下无可展示实体，可尝试展开补充信息或放宽筛选。</div>'}</div>`;
          host.querySelectorAll("[data-mob-density]").forEach((btn) => {
            btn.addEventListener("click", () => {
              state.timelineDensity = btn.dataset.mobDensity;
              state.mobileExpandedEras.clear();
              renderMain();
              syncUrl();
            });
          });
          host.querySelectorAll("[data-expand-era]").forEach((btn) => {
            btn.addEventListener("click", () => {
              state.mobileExpandedEras.add(btn.dataset.expandEra);
              renderMain();
            });
          });
          document.getElementById("mobileToggleSupp")?.addEventListener("click", () => {
            state.showSupplementaryLanes = !state.showSupplementaryLanes;
            renderFilters();
            renderMain();
          });
          host.querySelectorAll(".mobile-tl-card").forEach((card) => {
            card.addEventListener("click", () => selectNode(card.dataset.nid));
          });
          return;
        }

        // Desktop: 1) Build lanes & LOD cluster partitions
        function cardMetrics(tier) {
          if (tier === "supplementary") {
            return isCompact ? { w: 148, h: 36 } : { w: 168, h: 44 };
          }
          return isCompact ? { w: 168, h: 46 } : { w: 204, h: 62 };
        }
        const CLUSTER_METRICS = { w: 108, h: 34 };
        const ROW_GAP = isCompact ? 7 : 9;
        const LANE_PAD = isCompact ? 8 : 10;

        let lanes = [];
        let suppCountHidden = 0;
        if (state.timelineGroup === "kind") {
          const primaryKinds = TAX.node_kinds.filter((k) => k.tier === "primary");
          const suppKinds = TAX.node_kinds.filter((k) => k.tier === "supplementary");

          primaryKinds.forEach((k) => {
            const items = nodes.filter((n) => n.node_kind === k.id).sort(byChrono);
            if (items.length) {
              lanes.push({
                id: k.id,
                title: `${k.icon} ${locKindLabel(k)}`,
                tier: "primary",
                color: k.color,
                items,
                metrics: cardMetrics("primary"),
              });
            }
          });

          const suppLanes = [];
          suppKinds.forEach((k) => {
            const items = nodes.filter((n) => n.node_kind === k.id).sort(byChrono);
            if (items.length) {
              suppCountHidden += items.length;
              suppLanes.push({
                id: k.id,
                title: `${k.icon} ${locKindLabel(k)}`,
                tier: "supplementary",
                color: k.color,
                items,
                metrics: cardMetrics("supplementary"),
              });
            }
          });

          if (suppLanes.length) {
            lanes.push({
              id: "_divider",
              isDivider: true,
              count: suppCountHidden,
              height: 32,
            });
            if (state.showSupplementaryLanes) {
              lanes.push(...suppLanes);
            }
          }
        } else if (state.timelineGroup === "discipline") {
          (TAX.disciplines || []).forEach((d) => {
            const items = nodes
              .filter((n) => (n.primary_discipline || "physics") === d.id)
              .sort(byChrono);
            if (items.length) {
              lanes.push({
                id: d.id,
                title: `${d.icon || "📚"} ${locDiscLabel(d)}`,
                tier: "primary",
                color: d.color,
                items,
                metrics: cardMetrics("primary"),
              });
            }
          });
        } else {
          TAX.impact_domains.forEach((d) => {
            const items = nodes.filter((n) => (n.impact_domains[0] || "") === d.id).sort(byChrono);
            if (items.length) {
              lanes.push({
                id: d.id,
                title: locImpactLabel(d),
                tier: "primary",
                color: d.color,
                items,
                metrics: cardMetrics("primary"),
              });
            }
          });
          const internalItems = nodes.filter((n) => !n.impact_domains.length).sort(byChrono);
          if (internalItems.length) {
            lanes.push({
              id: "_internal",
              title: t("internalBase"),
              tier: "primary",
              color: "#475569",
              items: internalItems,
              metrics: cardMetrics("primary"),
            });
          }
        }

        let visibleCardsTotal = 0;
        let visibleClustersTotal = 0;
        lanes.forEach((lane) => {
          if (lane.isDivider) return;
          const visible = [];
          const clusterMap = new Map();
          lane.items.forEach((n) => {
            const ckey = getClusterKeyForNode(lane.id, n, isPanorama);
            const show =
              (n.importance_tier || 3) <= effTier ||
              n.id === state.selectedId ||
              state.expandedClusters.has(ckey);
            if (show) {
              visible.push({ isCluster: false, node: n, year: n.year, era_id: n.era_id });
              visibleCardsTotal += 1;
            } else {
              if (!clusterMap.has(ckey)) clusterMap.set(ckey, []);
              clusterMap.get(ckey).push(n);
            }
          });

          const clusters = [];
          clusterMap.forEach((cItems, ckey) => {
            if (cItems.length === 1) {
              // Avoid replacing a single item with a pill
              visible.push({ isCluster: false, node: cItems[0], year: cItems[0].year, era_id: cItems[0].era_id });
              visibleCardsTotal += 1;
              return;
            }
            cItems.sort((a, b) => a.year - b.year);
            const midYear = cItems[Math.floor(cItems.length / 2)].year;
            clusters.push({
              isCluster: true,
              clusterKey: ckey,
              laneId: lane.id,
              era_id: cItems[0].era_id,
              year: midYear,
              items: cItems,
              count: cItems.length,
            });
            visibleClustersTotal += 1;
          });

          lane.renderItems = visible.concat(clusters).sort((a, b) => {
            const eo = (ERA_MAP.get(a.era_id)?.order || 0) - (ERA_MAP.get(b.era_id)?.order || 0);
            return eo || a.year - b.year || (a.isCluster ? 1 : -1);
          });
        });

        const countEl = document.getElementById("navCountTag");
        if (countEl) {
          countEl.textContent =
            visibleCardsTotal < nodes.length
              ? `${visibleCardsTotal} / ${nodes.length} 项`
              : `${nodes.length} 项`;
        }

        // 2) Compute elastic width & rank-blended mapping per era
        const renderedLanes = lanes.filter((l) => !l.isDivider);
        const eraRenderMap = new Map();
        activeEras.forEach((era) => {
          const eraItems = [];
          let maxInAnyLane = 0;
          renderedLanes.forEach((lane) => {
            const sub = lane.renderItems.filter((it) => it.era_id === era.id);
            if (sub.length > maxInAnyLane) maxInAnyLane = sub.length;
            eraItems.push(...sub);
          });
          eraRenderMap.set(era.id, { era, eraItems, maxInAnyLane });
        });

        const segList = [];
        let totalBaseW = 0;
        if (isPanorama) {
          activeEras.forEach((era, idx) => {
            const info = eraRenderMap.get(era.id);
            const cnt = info ? info.maxInAnyLane : 0;
            const hasAny = info && info.eraItems.length > 0;
            const baseW = !hasAny ? 120 : Math.max(185, Math.min(1850, Math.round(64 + cnt * 74)));
            segList.push({ era, idx, cnt, baseW, x: 0, w: baseW });
            totalBaseW += baseW;
          });
        } else {
          const info = eraRenderMap.get(state.eraId);
          const maxVis = info ? info.maxInAnyLane : Math.min(30, nodes.length);
          totalBaseW = Math.max(880, Math.min(2100, Math.round(280 + maxVis * 72)));
        }

        _setLastBaseW(totalBaseW);
        const canvasW = Math.max(900, Math.round(totalBaseW * state.timelineZoom));
        const segMap = new Map();
        if (isPanorama) {
          let curX = 0;
          segList.forEach((seg, i) => {
            const w =
              i === segList.length - 1
                ? Math.max(140, canvasW - curX)
                : Math.round((seg.baseW / Math.max(1, totalBaseW)) * canvasW);
            seg.x = curX;
            seg.w = w;
            curX += w;
            segMap.set(seg.era.id, seg);
          });
        }

        const curEra = !isPanorama ? ERA_MAP.get(state.eraId) : null;
        const spanRaw = curEra ? Math.max(20, curEra.end_year - curEra.start_year) : 160;
        const pad = Math.max(4, Math.round(spanRaw * 0.04));
        const MIN_Y = curEra ? curEra.start_year - pad : -1600;
        const MAX_Y = curEra ? curEra.end_year + pad : 2026;
        const SPAN = Math.max(10, MAX_Y - MIN_Y);

        function buildEraControlPoints(era, eraItems, minY, maxY) {
          const startY = minY !== undefined ? minY : era.start_year;
          const endY = maxY !== undefined ? maxY : era.end_year;
          const span = Math.max(1, endY - startY);
          const rawYears = Array.from(
            new Set(
              eraItems
                .map((it) => Math.max(startY, Math.min(endY, it.year)))
                .filter((y) => y > startY && y < endY)
            )
          ).sort((a, b) => a - b);

          const pts = [{ y: startY, r: 0 }];
          const n = rawYears.length;
          for (let i = 0; i < n; i++) {
            const y = rawYears[i];
            const rankR = (i + 0.5) / n;
            const linR = (y - startY) / span;
            let blended = 0.7 * rankR + 0.3 * linR;
            const prevR = pts[pts.length - 1].r;
            blended = Math.max(prevR + 0.002, Math.min(0.996 - (n - 1 - i) * 0.002, blended));
            pts.push({ y, r: blended });
          }
          pts.push({ y: endY, r: 1 });
          return pts;
        }

        const eraCtrlPoints = new Map();
        if (isPanorama) {
          activeEras.forEach((era) => {
            const info = eraRenderMap.get(era.id);
            eraCtrlPoints.set(era.id, buildEraControlPoints(era, info ? info.eraItems : []));
          });
        } else if (curEra) {
          const info = eraRenderMap.get(curEra.id);
          eraCtrlPoints.set(curEra.id, buildEraControlPoints(curEra, info ? info.eraItems : [], MIN_Y, MAX_Y));
        }

        function eraYearRatio(eraId, year) {
          const era = ERA_MAP.get(eraId);
          const startY = !isPanorama && eraId === state.eraId ? MIN_Y : (era ? era.start_year : MIN_Y);
          const endY = !isPanorama && eraId === state.eraId ? MAX_Y : (era ? era.end_year : MAX_Y);
          const span = Math.max(1, endY - startY);
          const clamped = Math.max(startY, Math.min(endY, year));
          if (state.timelineScaleMode === "linear") {
            return (clamped - startY) / span;
          }
          const pts = eraCtrlPoints.get(eraId);
          if (!pts || pts.length < 2) return (clamped - startY) / span;
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            if (clamped <= b.y) {
              const t = (clamped - a.y) / Math.max(1e-6, b.y - a.y);
              return a.r + t * (b.r - a.r);
            }
          }
          return 1;
        }

        function yearToX(year, cardW) {
          const ratio = eraYearRatio(state.eraId, year);
          const raw = 20 + ratio * (canvasW - 40 - cardW);
          return Math.max(12, Math.min(canvasW - cardW - 12, Math.round(raw)));
        }

        function itemToX(item, cardW) {
          if (!isPanorama) return yearToX(item.year, cardW);
          const seg = segMap.get(item.era_id);
          if (!seg) return 12;
          const ratio = eraYearRatio(item.era_id, item.year);
          const innerW = Math.max(4, seg.w - cardW - 20);
          const raw = seg.x + 10 + ratio * innerW;
          return Math.max(seg.x + 6, Math.min(canvasW - cardW - 12, Math.round(raw)));
        }

        function yearToGlobalRatio(eraId, year) {
          if (!isPanorama) return eraYearRatio(state.eraId, year);
          const seg = segMap.get(eraId);
          if (!seg) return 0;
          const r = eraYearRatio(eraId, year);
          return (seg.x + r * seg.w) / Math.max(1, canvasW);
        }

        // 3) Pack visible cards and cluster pills greedily per lane
        const cardCoords = new Map();
        let curTop = 0;
        lanes.forEach((lane) => {
          if (lane.isDivider) {
            lane.top = curTop;
            curTop += lane.height;
            return;
          }
          const rowEnds = [];
          lane.placements = [];
          lane.renderItems.forEach((it) => {
            const cw = it.isCluster ? CLUSTER_METRICS.w : lane.metrics.w;
            const ch = it.isCluster ? CLUSTER_METRICS.h : lane.metrics.h;
            const x = itemToX(it, cw);
            let rowIdx = rowEnds.findIndex((endX) => endX + 10 <= x);
            if (rowIdx === -1) {
              rowIdx = rowEnds.length;
              rowEnds.push(x + cw);
            } else {
              rowEnds[rowIdx] = x + cw;
            }
            const rowTop = curTop + LANE_PAD + rowIdx * (lane.metrics.h + ROW_GAP);
            const y = it.isCluster ? rowTop + Math.max(0, Math.round((lane.metrics.h - ch) / 2)) : rowTop;
            lane.placements.push({ item: it, x, y, w: cw, h: ch });
            if (!it.isCluster) {
              cardCoords.set(it.node.id, { x, y, w: cw, h: ch, cx: x + cw / 2, cy: y + ch / 2 });
            }
          });
          const rowsCount = Math.max(1, rowEnds.length);
          lane.top = curTop;
          lane.height = LANE_PAD * 2 + rowsCount * lane.metrics.h + (rowsCount - 1) * ROW_GAP;
          curTop += lane.height;
        });

        const totalH = Math.max(curTop, 320);
        const fmtYearTick = fmtYearTickLoc;

        let ticks = [];
        let eraBandsHtml = "";
        if (isPanorama) {
          ticks = segList.map((seg, i) => {
            const segTitle = getEraTitleForDisc(seg.era, state.disciplineId);
            return `<div class="axis-era-band ${i % 2 === 1 ? "alt" : ""}" data-jump-era="${seg.era.id}" style="left:${seg.x}px;width:${seg.w}px;" title="点击精读「${escapeHtml(segTitle)}（${escapeHtml(seg.era.range_label)}）」">
              <span>${escapeHtml(segTitle)}</span>
              <span class="axis-era-range">${escapeHtml(locEraRange(seg.era))}</span>
            </div>`;
          });
          eraBandsHtml = segList
            .map((seg, i) => `<div class="era-pano-band ${i % 2 === 1 ? "alt" : ""}" style="left:${seg.x}px;width:${seg.w}px;"></div>`)
            .join("");
        } else {
          const REF_CARD_W = isCompact ? 168 : 204;
          const majorYears =
            (curEra?.major_years && (curEra.major_years[state.disciplineId] || curEra.major_years.default)) || [];
          const majorXs = majorYears.map((my) => yearToX(my, REF_CARD_W) + REF_CARD_W / 2);
          const step = SPAN > 900 ? (canvasW < 1250 ? 400 : 200) : SPAN > 120 ? (canvasW < 1150 ? 20 : 10) : SPAN > 40 ? 5 : 2;
          const firstTick = Math.ceil(MIN_Y / step) * step;
          let lastTickX = -999;
          for (let y = firstTick; y <= MAX_Y; y += step) {
            const x = yearToX(y, REF_CARD_W) + REF_CARD_W / 2;
            const nearMajor = majorXs.some((mx) => Math.abs(mx - x) < 64);
            if (!nearMajor && x - lastTickX >= 56) {
              ticks.push(`<div class="axis-tick" style="left:${x}px">${fmtYearTick(y)}</div>`);
              lastTickX = x;
            }
          }
          majorYears.forEach((my, idx) => {
            const x = majorXs[idx];
            ticks.push(`<div class="axis-tick major" style="left:${x}px;background:var(--surface);z-index:2;padding-right:4px;">${fmtYearTick(my)}${escapeHtml(t("landmarkSuffix"))}</div>`);
          });
        }

        const laneLabelsHtml = lanes
          .map((l) => {
            if (l.isDivider) {
              return `<div class="lane-label-box lane-divider" data-toggle-supp="1" style="height:${l.height}px;" title="点击展开或收起补充泳道">
                <span>${escapeHtml(state.showSupplementaryLanes ? t("suppLayerOpen") : t("suppLayerClosed"))}</span>
              </div>`;
            }
            const cleanTitle = l.title.replace(/^[^\u4e00-\u9fffA-Za-z0-9]+/, "").trim();
            const visCnt = l.renderItems.reduce((acc, it) => acc + (it.isCluster ? 0 : 1), 0);
            const subLabel = visCnt < l.items.length ? `${visCnt}/${l.items.length} ${t("itemsUnit")}` : `${l.items.length} ${t("itemsUnit")}`;
            return `<div class="lane-label-box tier-${l.tier}" style="height:${l.height}px;">
              <div class="lane-label-title" style="color:${l.color}">${escapeHtml(cleanTitle)}</div>
              <div class="lane-label-sub">${subLabel}</div>
            </div>`;
          })
          .join("");

        const laneBandsHtml = lanes
          .map((l, i) => {
            if (l.isDivider) {
              return `<div class="tl-sep-band" data-toggle-supp="1" style="top:${l.top}px;height:${l.height}px;">
                <span>${escapeHtml(state.showSupplementaryLanes ? t("suppBandOpen") : t("suppBandClosed"))} (${escapeHtml(t("suppBandSub"))} · ${l.count})</span>
              </div>`;
            }
            return `<div class="lane-band tier-${l.tier} ${i % 2 === 1 ? "alt" : ""}" style="top:${l.top}px;height:${l.height}px;"></div>`;
          })
          .join("");

        const cardsHtml = lanes
          .filter((l) => !l.isDivider)
          .flatMap((l) =>
            l.placements.map(({ item, x, y, w, h }) => {
              if (item.isCluster) {
                const topSample = item.items[0]?.title || "";
                const pillTip = `点击原地展开该时段聚合的 ${item.count} 个实体（含 ${topSample} 等）`;
                return `<button class="tl-cluster-pill" data-cluster-key="${escapeHtml(item.clusterKey)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;" title="${escapeHtml(pillTip)}">
                  <span>+${item.count} ${escapeHtml(t("clusterExpand"))}</span>
                </button>`;
              }
              const node = item.node;
              const kind = KIND_MAP.get(node.node_kind);
              const tierCls = l.tier === "supplementary" ? "tier-supplementary" : "tier-primary";
              const l1Cls = node.importance_tier === 1 && l.tier === "primary" ? "tier-l1" : "";
              const compactCls = isCompact ? "compact" : "";
              const thumbHtml = l.tier === "primary" ? renderThumbHtml(node) : "";
              const impactDots =
                l.tier === "primary" && node.impact_domains.length
                  ? `<span class="tl-impact-dots">${node.impact_domains
                      .slice(0, 3)
                      .map((did) => `<span class="tl-impact-dot" style="background:${IMPACT_MAP.get(did)?.color || "#64748b"}" title="辐射：${escapeHtml(IMPACT_MAP.get(did)?.label || did)}"></span>`)
                      .join("")}</span>`
                  : "";
              const regionTag = !isCompact && node.region !== "western" ? ` · ${REGION_MAP.get(node.region)?.label || node.region}` : "";
              const l1Mark = l1Cls ? `<span class="tl-l1-mark" title="L1 主干锚点">★</span>` : "";
              return `<div class="tl-card ${tierCls} ${compactCls} ${l1Cls}" data-nid="${node.id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-left-color:${kind.color};">
                ${thumbHtml}
                <div class="tl-card-main">
                  <div class="tl-card-top">
                    <span>${l1Mark}${escapeHtml(locShortYear(node))}${escapeHtml(regionTag)}</span>
                    ${impactDots}
                  </div>
                  <div class="tl-card-title" title="${escapeHtml(locTitle(node))}">${escapeHtml(locTitle(node))}</div>
                  ${!isCompact && l.tier === "primary" ? `<div class="tl-card-en" title="${escapeHtml(locSubTitle(node))}">${escapeHtml(locSubTitle(node))}</div>` : ""}
                </div>
              </div>`;
            })
          )
          .join("");

        host.innerHTML = `
          <div class="timeline-outer" style="width:${canvasW + 118}px;">
            <div class="timeline-header-row">
              <div class="timeline-corner">${escapeHtml(t("laneCorner"))}</div>
              <div class="timeline-axis" style="width:${canvasW}px;">${ticks.join("")}</div>
            </div>
            <div class="timeline-body">
              <div class="timeline-lane-labels">${laneLabelsHtml}</div>
              <div class="timeline-canvas" style="width:${canvasW}px;height:${totalH}px;">
                ${eraBandsHtml}
                ${laneBandsHtml}
                <svg class="timeline-svg" id="timelineSvg" width="${canvasW}" height="${totalH}"></svg>
                ${cardsHtml}
              </div>
            </div>
          </div>
        `;

        host.querySelectorAll("[data-jump-era]").forEach((el) => {
          el.addEventListener("click", () => {
            state.eraId = el.dataset.jumpEra;
            host.scrollLeft = 0;
            renderHeaderStats();
            renderEraRibbon();
            renderMain();
            syncUrl();
          });
        });

        host.querySelectorAll("[data-toggle-supp]").forEach((el) => {
          el.addEventListener("click", () => {
            state.showSupplementaryLanes = !state.showSupplementaryLanes;
            renderFilters();
            renderMain();
          });
        });

        host.querySelectorAll("[data-cluster-key]").forEach((el) => {
          el.addEventListener("click", (ev) => {
            ev.stopPropagation();
            state.expandedClusters.add(el.dataset.clusterKey);
            renderMain();
          });
        });

        function updateTimelineHighlights() {
          const focusId = state.hoveredId || state.selectedId;
          const connectedSet = new Set();
          const activeEdges = new Set();
          if (focusId && cardCoords.has(focusId)) {
            connectedSet.add(focusId);
            edges.forEach((e) => {
              if (e.source === focusId || e.target === focusId) {
                connectedSet.add(e.source);
                connectedSet.add(e.target);
                activeEdges.add(e.id);
              }
            });
          }

          host.querySelectorAll(".tl-card").forEach((card) => {
            const nid = card.dataset.nid;
            card.classList.toggle("selected", nid === state.selectedId);
            card.classList.toggle("connected", Boolean(focusId && nid !== state.selectedId && connectedSet.has(nid)));
            card.classList.toggle("dimmed", Boolean(focusId && !connectedSet.has(nid)));
          });

          const svg = document.getElementById("timelineSvg");
          if (!svg) return;
          if (!state.timelineShowLines) {
            svg.innerHTML = "";
            return;
          }

          const defs = `<defs>
            <marker id="tlArrow" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
              <path d="M0,0 L7,3 L0,6 Z" fill="context-stroke" />
            </marker>
          </defs>`;

          const paths = edges
            .map((e) => {
              const p1 = cardCoords.get(e.source);
              const p2 = cardCoords.get(e.target);
              if (!p1 || !p2) return "";
              const rel = REL_MAP.get(e.relation_type);
              const isAct = activeEdges.has(e.id);
              if (!focusId && visibleCardsTotal > 90) {
                const n1 = NODE_MAP.get(e.source);
                const n2 = NODE_MAP.get(e.target);
                if (!n1 || !n2 || n1.importance_tier > 2 || n2.importance_tier > 2) return "";
              }
              const opacity = focusId ? (isAct ? 0.92 : 0.05) : (visibleCardsTotal > 90 ? 0.16 : 0.24);
              const sw = isAct ? 2.2 : 1.15;
              const dx = p2.cx - p1.cx;
              const bend = Math.max(36, Math.abs(dx) * 0.35);
              const c1x = p1.cx + (dx >= 0 ? bend : -bend);
              const c2x = p2.cx - (dx >= 0 ? bend : -bend);
              const dash = rel.dashed ? 'stroke-dasharray="5 4"' : "";
              const marker = rel.group === "parallel" ? "" : 'marker-end="url(#tlArrow)"';
              return `<path d="M ${p1.cx} ${p1.cy} C ${c1x} ${p1.cy}, ${c2x} ${p2.cy}, ${p2.cx} ${p2.cy}"
                fill="none" stroke="${rel.color}" stroke-width="${sw}" stroke-opacity="${opacity}" ${dash} ${marker} />`;
            })
            .join("");

          svg.innerHTML = defs + paths;
        }

        host.querySelectorAll(".tl-card").forEach((card) => {
          const nid = card.dataset.nid;
          card.addEventListener("mouseenter", (ev) => {
            state.hoveredId = nid;
            updateTimelineHighlights();
            if (isCompact) showTlHoverCard(NODE_MAP.get(nid), ev);
          });
          card.addEventListener("mousemove", (ev) => {
            if (isCompact) positionTlHoverCard(ev);
          });
          card.addEventListener("mouseleave", () => {
            state.hoveredId = null;
            updateTimelineHighlights();
            hideTlHoverCard();
          });
          card.addEventListener("click", (ev) => {
            ev.stopPropagation();
            hideTlHoverCard();
            selectNode(nid);
          });
        });

        updateTimelineHighlights();
        renderTimelineMinimap(nodes, isPanorama, segList, yearToGlobalRatio);

        if (state.pendingTimelineScrollId && cardCoords.has(state.pendingTimelineScrollId)) {
          const c = cardCoords.get(state.pendingTimelineScrollId);
          state.pendingTimelineScrollId = null;
          host.scrollLeft = Math.max(0, c.x + 118 - host.clientWidth / 2);
        }
      }


    return renderTimeline(nodes, edges);
  }

  function hideTlHoverCardApi() {
    const card = document.getElementById("tlHoverCard");
    if (card) card.classList.remove("open");
  }

  function renderTimelineMinimapApi(allFilteredNodes, isPanorama, segList, yearToGlobalRatio) {
    const mm = document.getElementById("timelineMinimap");
    if (!mm) return;
    if (!allFilteredNodes || !allFilteredNodes.length || !segList || !segList.length) {
      mm.classList.remove("visible");
      mm.innerHTML = "";
      return;
    }
    if (!ctx) return;
    // Trigger via timeline module when needed
    mm.classList.remove("visible");
  }

  window.SCIHIST_TIMELINE = {
    init,
    renderTimeline: renderTimelineApi,
    renderTimelineMinimap: renderTimelineMinimapApi,
    hideTlHoverCard: hideTlHoverCardApi,
    getLastBaseW: () => lastTimelineBaseW,
  };
})();
