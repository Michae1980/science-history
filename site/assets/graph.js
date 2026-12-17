(function () {
  "use strict";
  let ctx = null;
  let forceAnimId = null;

  function init(nextCtx) {
    ctx = nextCtx;
  }

  function ensureCtx() {
    if (!ctx) throw new Error("SCIHIST_GRAPH not initialized");
    return ctx;
  }

  function stopForceGraph() {
    if (forceAnimId) {
      cancelAnimationFrame(forceAnimId);
      forceAnimId = null;
    }
  }

  function renderFocusGraphApi(nodes, edges) {
    const {
      ERA_MAP, IMPACT_MAP, KIND_MAP, NODE_MAP, REL_MAP, TAX,
      escapeHtml, locEdge, locKindLabel, locRelLabel, locSubTitle,
      locSummary, locTitle, locYear, renderDrawer, renderMain,
      renderTabs, selectNode, state, syncUrl, t,
    } = ensureCtx();
      // ------------------- Mode 2A: Focus Graph View -------------------
      function renderFocusGraph(nodes, edges) {
        const host = document.getElementById("canvasHost");
        const nodeSet = new Set(nodes.map((n) => n.id));
        if (!state.selectedId || !nodeSet.has(state.selectedId)) {
          state.selectedId = nodeSet.has("brk-principia") ? "brk-principia" : nodes[0]?.id || null;
          renderDrawer();
        }
        if (!state.selectedId) {
          host.innerHTML = '<div class="empty-state">当前筛选条件下无实体可聚焦，请调整筛选条件。</div>';
          return;
        }

        const focusNode = NODE_MAP.get(state.selectedId);
        const focusKind = KIND_MAP.get(focusNode.node_kind);

        const upstream = [];
        const downstream = [];
        const parallels = [];

        edges.forEach((e) => {
          const rel = REL_MAP.get(e.relation_type);
          if (rel.group === "parallel") {
            if (e.source === focusNode.id) parallels.push({ edge: e, peer: NODE_MAP.get(e.target) });
            else if (e.target === focusNode.id) parallels.push({ edge: e, peer: NODE_MAP.get(e.source) });
          } else {
            if (e.target === focusNode.id) upstream.push({ edge: e, peer: NODE_MAP.get(e.source) });
            else if (e.source === focusNode.id) downstream.push({ edge: e, peer: NODE_MAP.get(e.target) });
          }
        });

        function renderSideCard(item, side) {
          const k = KIND_MAP.get(item.peer.node_kind);
          const rel = REL_MAP.get(item.edge.relation_type);
          const eLoc = locEdge(item.edge);
          const thumbHtml = item.peer.thumb
            ? `<img class="focus-thumb-mini" src="${escapeHtml(item.peer.thumb.src)}" alt="${escapeHtml(locTitle(item.peer))}" loading="lazy" />`
            : "";
          return `<div class="focus-node-card" data-focus-jump="${item.peer.id}" data-side="${side}" style="border-left-color:${k.color};">
            <span class="rel-badge" style="background:${rel.color}18;color:${rel.color};">${escapeHtml(locRelLabel(rel))} · ${escapeHtml(eLoc.label)}</span>
            <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
              ${thumbHtml}
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:13.5px;">${k.icon} ${escapeHtml(locTitle(item.peer))}</div>
                <div style="font-size:11px;color:var(--text-muted);">${escapeHtml(locSubTitle(item.peer))}</div>
                <div style="font-size:11px;color:var(--text-faint);">${escapeHtml(locYear(item.peer))}</div>
              </div>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${escapeHtml(eLoc.note)}</div>
          </div>`;
        }

        const impactPills = focusNode.impact_domains
          .map((did) => {
            const d = IMPACT_MAP.get(did);
            return `<span class="meta-chip" style="border-color:${d.color};color:${d.color};">${escapeHtml(d.label)}</span>`;
          })
          .join("");

        const centerThumbHtml = focusNode.thumb
          ? `<div style="margin:8px 0;text-align:center;background:var(--surface-subtle);border-radius:8px;padding:6px;">
              <img src="${escapeHtml(focusNode.thumb.src)}" alt="${escapeHtml(focusNode.title)}" style="max-height:130px;max-width:100%;object-fit:contain;border-radius:6px;" />
            </div>`
          : "";

        host.innerHTML = `
          <div class="focus-wrap" id="focusWrap">
            <svg class="focus-svg" id="focusSvg"></svg>
            <div class="focus-grid">
              <div class="focus-col">
                <div class="focus-col-title"><span>${escapeHtml(t("focusUpstream"))}</span><span>${upstream.length}</span></div>
                ${upstream.length ? upstream.map((i) => renderSideCard(i, "left")).join("") : `<div class="meta-chip">${escapeHtml(t("focusNoUp"))}</div>`}
              </div>

              <div class="focus-col focus-col-center">
                <div class="focus-col-title"><span>${escapeHtml(t("focusCenter"))}</span><span>${escapeHtml(locKindLabel(focusKind))}</span></div>
                <div class="focus-center-card" id="focusCenterCard">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <span class="kind-badge" style="background:${focusKind.bg};color:${focusKind.color};">${focusKind.icon} ${escapeHtml(locKindLabel(focusKind))}</span>
                    <span style="font-size:12px;color:var(--text-faint);">${escapeHtml(locYear(focusNode))}</span>
                  </div>
                  <h3 style="margin:8px 0 2px;font-family:var(--font-serif);font-size:18px;">${escapeHtml(locTitle(focusNode))}</h3>
                  <div style="font-size:12px;color:var(--text-faint);margin-bottom:6px;">${escapeHtml(locSubTitle(focusNode))}</div>
                  ${centerThumbHtml}
                  <p style="margin:0 0 10px;font-size:13px;line-height:1.6;">${escapeHtml(locSummary(focusNode))}</p>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">${impactPills}</div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="btn" id="btnLocateInTimeline">${escapeHtml(t("locateTimeline"))}</button>
                  </div>
                </div>
              </div>

              <div class="focus-col">
                <div class="focus-col-title"><span>${escapeHtml(t("focusDownstream"))}</span><span>${downstream.length}</span></div>
                ${downstream.length ? downstream.map((i) => renderSideCard(i, "right")).join("") : `<div class="meta-chip">${escapeHtml(t("focusNoDown"))}</div>`}
              </div>
            </div>

            ${
              parallels.length
                ? `<div class="focus-parallel-zone" id="focusParallelZone">
                    <div style="font-weight:700;font-size:12.5px;color:#7e22ce;">${escapeHtml(t("focusParallel"))} (${parallels.length})</div>
                    <div class="focus-parallel-grid">${parallels.map((i) => renderSideCard(i, "bottom")).join("")}</div>
                  </div>`
                : ""
            }
          </div>
        `;

        host.querySelectorAll("[data-focus-jump]").forEach((card) => {
          card.addEventListener("click", () => selectNode(card.dataset.focusJump));
        });
        const locBtn = document.getElementById("btnLocateInTimeline");
        if (locBtn) {
          locBtn.addEventListener("click", () => {
            state.mainView = "timeline";
            renderTabs();
            renderMain();
            syncUrl();
          });
        }

        function drawFocusConnectors() {
          const wrap = document.getElementById("focusWrap");
          const svg = document.getElementById("focusSvg");
          const center = document.getElementById("focusCenterCard");
          if (!wrap || !svg || !center) return;

          const wr = wrap.getBoundingClientRect();
          const cr = center.getBoundingClientRect();
          svg.setAttribute("width", wrap.scrollWidth);
          svg.setAttribute("height", wrap.scrollHeight);

          const cxLeft = cr.left - wr.left;
          const cxRight = cr.right - wr.left;
          const cxMid = cxLeft + cr.width / 2;
          const cyMid = cr.top - wr.top + cr.height / 2;
          const cyBottom = cr.bottom - wr.top;

          const paths = [];
          wrap.querySelectorAll("[data-focus-jump]").forEach((card) => {
            const side = card.dataset.side;
            const r = card.getBoundingClientRect();
            if (side === "left") {
              const x1 = r.right - wr.left;
              const y1 = r.top - wr.top + r.height / 2;
              const c1 = x1 + (cxLeft - x1) * 0.5;
              paths.push(`<path d="M ${x1} ${y1} C ${c1} ${y1}, ${c1} ${cyMid}, ${cxLeft} ${cyMid}" fill="none" stroke="#1d4ed8" stroke-opacity="0.42" stroke-width="1.8"/>`);
            } else if (side === "right") {
              const x2 = r.left - wr.left;
              const y2 = r.top - wr.top + r.height / 2;
              const c1 = cxRight + (x2 - cxRight) * 0.5;
              paths.push(`<path d="M ${cxRight} ${cyMid} C ${c1} ${cyMid}, ${c1} ${y2}, ${x2} ${y2}" fill="none" stroke="#be123c" stroke-opacity="0.45" stroke-width="1.8"/>`);
            } else if (side === "bottom") {
              const x2 = r.left - wr.left + r.width / 2;
              const y2 = r.top - wr.top;
              const my = cyBottom + (y2 - cyBottom) * 0.5;
              paths.push(`<path d="M ${cxMid} ${cyBottom} C ${cxMid} ${my}, ${x2} ${my}, ${x2} ${y2}" fill="none" stroke="#9333ea" stroke-opacity="0.55" stroke-width="1.8" stroke-dasharray="5 4"/>`);
            }
          });
          svg.innerHTML = paths.join("");
        }

        requestAnimationFrame(drawFocusConnectors);
        if (!window._phyhistFocusResizeBound) {
          window._phyhistFocusResizeBound = true;
          window.addEventListener("resize", () => {
            if (state.mainView === "graph" && state.graphSubView === "focus") {
              requestAnimationFrame(drawFocusConnectors);
            }
          });
        }
      }

    return renderFocusGraph(nodes, edges);
  }

  function renderForceGraphApi(nodes, edges) {
    const {
      ERA_MAP, IMPACT_MAP, KIND_MAP, NODE_MAP, REL_MAP, TAX,
      escapeHtml, locEdge, locKindLabel, locRelLabel, locSubTitle,
      locSummary, locTitle, locYear, renderDrawer, renderMain,
      renderTabs, selectNode, state, syncUrl, t,
    } = ensureCtx();
      // ------------------- Mode 2B: Global Force Graph View -------------------
      function renderForceGraph(nodes, edges) {
        if (forceAnimId) cancelAnimationFrame(forceAnimId);
        const host = document.getElementById("canvasHost");
        if (!nodes.length) {
          host.innerHTML = '<div class="empty-state">当前筛选条件下没有匹配节点。</div>';
          return;
        }

        const legendHtml = TAX.node_kinds
          .map((k) => `<span><span class="pill-dot" style="background:${k.color}"></span> ${escapeHtml(locKindLabel(k))}</span>`)
          .join("");

        host.innerHTML = `
          <div class="force-wrap">
            <canvas id="forceCanvas"></canvas>
            <div class="force-tooltip" id="forceTooltip"></div>
            <div class="force-legend">${legendHtml}</div>
          </div>
        `;

        const canvas = document.getElementById("forceCanvas");
        const tooltip = document.getElementById("forceTooltip");
        const ctx = canvas.getContext("2d");

        function resizeCanvas() {
          const dpr = window.devicePixelRatio || 1;
          canvas.width = Math.max(300, canvas.clientWidth * dpr);
          canvas.height = Math.max(240, canvas.clientHeight * dpr);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resizeCanvas();

        function nodeTargetX(meta) {
          const era = ERA_MAP.get(meta.era_id);
          if (!era) return 0;
          const sSpan = Math.max(1, era.end_year - era.start_year);
          const localRatio = Math.max(0, Math.min(1, (meta.year - era.start_year) / sSpan));
          if (state.eraId === "all") {
            const totalOrders = Math.max(1, TAX.eras.length - 1);
            const eraPos = ((era.order - 1) + localRatio * 0.85) / (totalOrders + 0.85);
            return (eraPos - 0.5) * 920;
          }
          return (localRatio - 0.5) * 440;
        }

        const simNodes = nodes.map((n, idx) => {
          const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2;
          const baseTx = nodeTargetX(n);
          return {
            id: n.id,
            meta: n,
            targetX: baseTx,
            x: baseTx + Math.cos(angle) * 110,
            y: Math.sin(angle) * 180,
            vx: 0,
            vy: 0,
            radius: 10 + Math.min(10, n.degree * 1.15),
          };
        });
        const simMap = new Map(simNodes.map((s) => [s.id, s]));
        const simEdges = edges
          .map((e) => ({ e, s: simMap.get(e.source), t: simMap.get(e.target) }))
          .filter((x) => x.s && x.t);

        let panX = canvas.clientWidth / 2;
        let panY = canvas.clientHeight / 2;
        let zoom = state.eraId === "all" ? 0.72 : 0.92;
        let dragNode = null;
        let isPanning = false;
        let lastMouse = { x: 0, y: 0 };
        let hoverNode = null;
        let movedDist = 0;
        let simSteps = 0;
        let maxVel = 1;

        function screenToWorld(sx, sy) {
          return { x: (sx - panX) / zoom, y: (sy - panY) / zoom };
        }

        function tickSimulation() {
          const repulse = state.forceRepulsion * 38;
          const linkDist = state.forceDistance;

          for (let i = 0; i < simNodes.length; i++) {
            const a = simNodes[i];
            for (let j = i + 1; j < simNodes.length; j++) {
              const b = simNodes[j];
              let dx = b.x - a.x;
              let dy = b.y - a.y;
              let dist2 = dx * dx + dy * dy + 0.01;
              if (dist2 < 160000) {
                const dist = Math.sqrt(dist2);
                const force = repulse / dist2;
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;
                a.vx -= fx;
                a.vy -= fy;
                b.vx += fx;
                b.vy += fy;
              }
            }
          }

          for (const { s, t } of simEdges) {
            const dx = t.x - s.x;
            const dy = t.y - s.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const k = 0.045;
            const pull = (dist - linkDist) * k;
            const fx = (dx / dist) * pull;
            const fy = (dy / dist) * pull;
            s.vx += fx;
            s.vy += fy;
            t.vx -= fx;
            t.vy -= fy;
          }

          let frameMaxV = 0;
          for (const n of simNodes) {
            // Subtle horizontal gravity toward chronological era order + center pull
            n.vx += (n.targetX - n.x) * 0.004;
            n.vy += -n.y * 0.008;

            if (n !== dragNode) {
              n.vx *= 0.84;
              n.vy *= 0.84;
              n.x += Math.max(-18, Math.min(18, n.vx));
              n.y += Math.max(-18, Math.min(18, n.vy));
              frameMaxV = Math.max(frameMaxV, Math.abs(n.vx), Math.abs(n.vy));
            }
          }
          maxVel = frameMaxV;
          simSteps += 1;
        }

        function renderScene() {
          if (state.mainView !== "graph" || state.graphSubView !== "force" || !canvas.isConnected) return;

          const w = canvas.clientWidth;
          const h = canvas.clientHeight;
          ctx.clearRect(0, 0, w, h);
          ctx.save();
          ctx.translate(panX, panY);
          ctx.scale(zoom, zoom);

          const isDark = document.documentElement.getAttribute("data-theme") === "dark";
          const focusId = hoverNode?.id || state.selectedId;
          const nbrSet = new Set();
          if (focusId) {
            nbrSet.add(focusId);
            simEdges.forEach(({ s, t }) => {
              if (s.id === focusId) nbrSet.add(t.id);
              if (t.id === focusId) nbrSet.add(s.id);
            });
          }

          // Edges
          for (const { e, s, t } of simEdges) {
            const rel = REL_MAP.get(e.relation_type);
            const active = focusId && (s.id === focusId || t.id === focusId);
            ctx.beginPath();
            if (rel.dashed) ctx.setLineDash([5, 4]);
            else ctx.setLineDash([]);
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(t.x, t.y);
            ctx.strokeStyle = rel.color;
            ctx.globalAlpha = focusId ? (active ? 0.88 : 0.1) : 0.36;
            ctx.lineWidth = active ? 2.2 : 1.15;
            ctx.stroke();
          }
          ctx.setLineDash([]);

          // Nodes
          ctx.font = "600 11px -apple-system, PingFang SC, sans-serif";
          ctx.textAlign = "center";
          for (const sn of simNodes) {
            const kind = KIND_MAP.get(sn.meta.node_kind);
            const dimmed = focusId && !nbrSet.has(sn.id);
            ctx.globalAlpha = dimmed ? 0.22 : 1;

            ctx.beginPath();
            ctx.arc(sn.x, sn.y, sn.radius, 0, Math.PI * 2);
            ctx.fillStyle = kind.color;
            ctx.fill();

            if (sn.id === state.selectedId || sn.id === hoverNode?.id) {
              ctx.lineWidth = 3;
              ctx.strokeStyle = isDark ? "#f8fafc" : "#0f172a";
              ctx.stroke();
            } else {
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = isDark ? "#0f172a" : "#ffffff";
              ctx.stroke();
            }

            ctx.fillStyle = isDark ? "#e2e8f0" : "#1e293b";
            const label = locTitle(sn.meta);
            const labelY = sn.y + sn.radius + 13;
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = isDark ? "rgba(15, 23, 42, 0.78)" : "rgba(246, 245, 240, 0.84)";
            ctx.fillRect(sn.x - tw / 2 - 4, labelY - 10, tw + 8, 14);
            ctx.fillStyle = isDark ? "#e2e8f0" : "#1e293b";
            ctx.fillText(label, sn.x, labelY);
          }

          ctx.restore();
          ctx.globalAlpha = 1;
        }

        function drawFrame() {
          if (state.mainView !== "graph" || state.graphSubView !== "force" || !canvas.isConnected) {
            forceAnimId = null;
            return;
          }
          tickSimulation();
          renderScene();
          if (simSteps >= 60 && maxVel <= 0.06 && !dragNode && !isPanning) {
            forceAnimId = null;
            return;
          }
          forceAnimId = requestAnimationFrame(drawFrame);
        }

        function wakeForce(reheat) {
          if (reheat) {
            simSteps = 0;
            maxVel = 1;
          }
          if (!forceAnimId) {
            forceAnimId = requestAnimationFrame(drawFrame);
          }
        }

        function findHit(sx, sy) {
          const wp = screenToWorld(sx, sy);
          for (let i = simNodes.length - 1; i >= 0; i--) {
            const sn = simNodes[i];
            const dx = wp.x - sn.x;
            const dy = wp.y - sn.y;
            if (dx * dx + dy * dy <= (sn.radius + 5) * (sn.radius + 5)) return sn;
          }
          return null;
        }

        canvas.addEventListener("mousedown", (ev) => {
          const rect = canvas.getBoundingClientRect();
          const sx = ev.clientX - rect.left;
          const sy = ev.clientY - rect.top;
          lastMouse = { x: ev.clientX, y: ev.clientY };
          movedDist = 0;
          const hit = findHit(sx, sy);
          if (hit) {
            dragNode = hit;
            wakeForce(true);
          } else {
            isPanning = true;
            canvas.classList.add("dragging");
            wakeForce(false);
          }
        });

        window.addEventListener("mousemove", (ev) => {
          if (state.mainView !== "graph" || state.graphSubView !== "force" || !canvas.isConnected) return;
          const rect = canvas.getBoundingClientRect();
          const sx = ev.clientX - rect.left;
          const sy = ev.clientY - rect.top;
          const dx = ev.clientX - lastMouse.x;
          const dy = ev.clientY - lastMouse.y;
          movedDist += Math.hypot(dx, dy);
          lastMouse = { x: ev.clientX, y: ev.clientY };

          if (dragNode) {
            const wp = screenToWorld(sx, sy);
            dragNode.x = wp.x;
            dragNode.y = wp.y;
            dragNode.vx = 0;
            dragNode.vy = 0;
            wakeForce(false);
          } else if (isPanning) {
            panX += dx;
            panY += dy;
            renderScene();
          } else {
            const hit = findHit(sx, sy);
            const prevHoverId = hoverNode?.id || null;
            hoverNode = hit;
            if (hit) {
              const kind = KIND_MAP.get(hit.meta.node_kind);
              tooltip.style.display = "block";
              tooltip.style.left = Math.min(rect.width - 260, sx + 14) + "px";
              tooltip.style.top = Math.min(rect.height - 90, sy + 14) + "px";
              tooltip.innerHTML = `<div style="font-weight:700;color:${kind.color}">${kind.icon} ${escapeHtml(locTitle(hit.meta))}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:1px;">${escapeHtml(locSubTitle(hit.meta))}</div>
                <div style="font-size:11px;color:var(--text-faint);margin:2px 0;">${escapeHtml(locYear(hit.meta))} · ${escapeHtml(t("degLabel"))} ${hit.meta.degree}</div>
                <div>${escapeHtml(locSummary(hit.meta))}</div>`;
              canvas.style.cursor = "pointer";
            } else {
              tooltip.style.display = "none";
              canvas.style.cursor = "grab";
            }
            if ((hit?.id || null) !== prevHoverId && !forceAnimId) {
              renderScene();
            }
          }
        });

        window.addEventListener("mouseup", () => {
          if (!canvas.isConnected) return;
          if (dragNode && movedDist < 6) {
            selectNode(dragNode.id);
          }
          dragNode = null;
          isPanning = false;
          canvas.classList.remove("dragging");
        });

        canvas.addEventListener(
          "wheel",
          (ev) => {
            ev.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const mx = ev.clientX - rect.left;
            const my = ev.clientY - rect.top;
            const factor = ev.deltaY < 0 ? 1.1 : 0.9;
            const nextZoom = Math.max(0.35, Math.min(2.6, zoom * factor));
            panX = mx - ((mx - panX) / zoom) * nextZoom;
            panY = my - ((my - panY) / zoom) * nextZoom;
            zoom = nextZoom;
            if (!forceAnimId) renderScene();
          },
          { passive: false }
        );

        let touchPinchDist = null;
        canvas.addEventListener(
          "touchstart",
          (ev) => {
            if (!canvas.isConnected) return;
            ev.preventDefault();
            const rect = canvas.getBoundingClientRect();
            if (ev.touches.length === 1) {
              const t = ev.touches[0];
              const sx = t.clientX - rect.left;
              const sy = t.clientY - rect.top;
              lastMouse = { x: t.clientX, y: t.clientY };
              movedDist = 0;
              touchPinchDist = null;
              const hit = findHit(sx, sy);
              if (hit) {
                dragNode = hit;
                wakeForce(true);
              } else {
                isPanning = true;
                wakeForce(false);
              }
            } else if (ev.touches.length === 2) {
              dragNode = null;
              isPanning = false;
              const t0 = ev.touches[0];
              const t1 = ev.touches[1];
              touchPinchDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
            }
          },
          { passive: false }
        );

        canvas.addEventListener(
          "touchmove",
          (ev) => {
            if (!canvas.isConnected) return;
            ev.preventDefault();
            const rect = canvas.getBoundingClientRect();
            if (ev.touches.length === 1) {
              const t = ev.touches[0];
              const sx = t.clientX - rect.left;
              const sy = t.clientY - rect.top;
              const dx = t.clientX - lastMouse.x;
              const dy = t.clientY - lastMouse.y;
              movedDist += Math.hypot(dx, dy);
              lastMouse = { x: t.clientX, y: t.clientY };
              if (dragNode) {
                const wp = screenToWorld(sx, sy);
                dragNode.x = wp.x;
                dragNode.y = wp.y;
                dragNode.vx = 0;
                dragNode.vy = 0;
                wakeForce(false);
              } else if (isPanning) {
                panX += dx;
                panY += dy;
                renderScene();
              }
            } else if (ev.touches.length === 2 && touchPinchDist) {
              const t0 = ev.touches[0];
              const t1 = ev.touches[1];
              const nextDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
              const mx = (t0.clientX + t1.clientX) / 2 - rect.left;
              const my = (t0.clientY + t1.clientY) / 2 - rect.top;
              const nextZoom = Math.max(0.35, Math.min(2.6, zoom * (nextDist / touchPinchDist)));
              panX = mx - ((mx - panX) / zoom) * nextZoom;
              panY = my - ((my - panY) / zoom) * nextZoom;
              zoom = nextZoom;
              touchPinchDist = nextDist;
              if (!forceAnimId) renderScene();
            }
          },
          { passive: false }
        );

        function endTouch(ev) {
          if (dragNode && movedDist < 10 && ev.touches.length === 0) {
            selectNode(dragNode.id);
          }
          if (ev.touches.length === 0) {
            dragNode = null;
            isPanning = false;
            touchPinchDist = null;
          }
        }
        canvas.addEventListener("touchend", endTouch);
        canvas.addEventListener("touchcancel", endTouch);

        window._wakeForce = wakeForce;
        const fitBtn = document.getElementById("btnForceFit");
        if (fitBtn) {
          fitBtn.addEventListener("click", () => {
            panX = canvas.clientWidth / 2;
            panY = canvas.clientHeight / 2;
            zoom = state.eraId === "all" ? 0.72 : 0.92;
            if (!forceAnimId) renderScene();
          });
        }
        const resetBtn = document.getElementById("btnForceReset");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => renderForceGraph(nodes, edges));
        }

        drawFrame();
      }


    return renderForceGraph(nodes, edges);
  }

  window.SCIHIST_GRAPH = {
    init,
    renderFocusGraph: renderFocusGraphApi,
    renderForceGraph: renderForceGraphApi,
    stopForceGraph,
  };
})();
