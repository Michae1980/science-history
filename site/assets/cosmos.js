(function () {
  "use strict";
  let ctx = null;
  let cosmosAnimId = null;

  function init(nextCtx) {
    ctx = nextCtx;
  }

  function ensureCtx() {
    if (!ctx) throw new Error("SCIHIST_COSMOS not initialized");
    return ctx;
  }

  function stopCosmos() {
    if (cosmosAnimId) {
      cancelAnimationFrame(cosmosAnimId);
      cosmosAnimId = null;
    }
    window._cosmosFocusNode = null;
  }

  function renderCosmosApi(nodes, edges) {
    const {
      ACTIVE_DISCIPLINES, DISC_MAP, KIND_MAP, REL_MAP, TAX,
      closeMobileDrawer, drawerEl, escapeHtml, getEraTitleForDisc,
      isEn, isMobileLayout, locDiscLabel, locEraRange, locKindLabel,
      locShortYear, locSubTitle, locSummary, locTitle, selectNode,
      shortEraLabel, state, t,
    } = ensureCtx();
      function renderCosmos(nodes, edges) {
        if (cosmosAnimId) {
          cancelAnimationFrame(cosmosAnimId);
          cosmosAnimId = null;
        }
        window._cosmosFocusNode = null;
        const host = document.getElementById("canvasHost");
        if (!nodes.length) {
          host.innerHTML = '<div class="cosmos-stage"><div class="empty-state" style="color:#cbd5e1;">当前筛选条件下没有可展示的星辰实体，请放宽筛选条件。</div></div>';
          return;
        }

        const activeEras = TAX.eras.filter((e) => e.status === "active").sort((a, b) => a.order - b.order);
        const presentEras = activeEras.filter((e) => nodes.some((n) => n.era_id === e.id));
        const erasUse = presentEras.length ? presentEras : activeEras;

        const kindLegend = TAX.node_kinds
          .map((k) => {
            const cMap = {
              scientist: "#e0f2fe",
              breakthrough: "#34d399",
              concept: "#c084fc",
              milestone: "#fbbf24",
              impact: "#fb7185",
            };
            const isSci = k.id === "scientist";
            return `<span class="cosmos-leg-item" style="${isSci ? "color:#ffffff;font-weight:700;" : ""}"><span class="cosmos-leg-dot" style="background:${cMap[k.id] || k.color};box-shadow:0 0 ${isSci ? 9 : 5}px ${cMap[k.id] || k.color};${isSci ? "width:10px;height:10px;" : ""}"></span>${escapeHtml(locKindLabel(k))}${isSci ? " ★" : ""}</span>`;
          })
          .join("");

        const eraRailBtns = erasUse
          .map((e) => {
            const lbl = shortEraLabel(e, state.disciplineId);
            return `<button class="cosmos-era-btn" data-cosmos-era="${e.id}" title="${escapeHtml(getEraTitleForDisc(e, state.disciplineId))} (${escapeHtml(e.range_label)})">
              <span>${escapeHtml(lbl)}</span>
              <span class="yr">${escapeHtml(locEraRange(e).split("–")[0])}</span>
            </button>`;
          })
          .join("");

        host.innerHTML = `
          <div class="cosmos-stage" id="cosmosStage">
            <canvas class="cosmos-canvas" id="cosmosCanvas"></canvas>
            <div class="cosmos-hud cosmos-hint">
              <span>✨ <strong>${escapeHtml(t("cosmosTitle"))}</strong></span>
              <span>${escapeHtml(state.disciplineId === "all" && ACTIVE_DISCIPLINES.length >= 2 ? t("cosmosHintAll") : t("cosmosHintSingle"))}</span>
            </div>
            <div class="cosmos-hud cosmos-era-rail" id="cosmosEraRail">${eraRailBtns}</div>
            <div class="cosmos-hud cosmos-legend">${kindLegend}</div>
            <div class="cosmos-hud cosmos-controls">
              <button class="cosmos-ctrl-btn ${state.cosmosAutoRotate ? "active" : ""}" id="btnCosmosOrbit">${escapeHtml(t("cosmosOrbit"))}</button>
              <button class="cosmos-ctrl-btn ${state.cosmosShowEdges ? "active" : ""}" id="btnCosmosEdges">${escapeHtml(t("cosmosEdges"))}</button>
              <button class="cosmos-ctrl-btn active" id="btnCosmosLabels">${escapeHtml(t("cosmosLabelsMinimal"))}</button>
              <button class="cosmos-ctrl-btn" id="btnCosmosReset">${escapeHtml(t("cosmosReset"))}</button>
            </div>
            <div class="cosmos-tooltip" id="cosmosTooltip"></div>
          </div>
        `;

        const stage = document.getElementById("cosmosStage");
        const canvas = document.getElementById("cosmosCanvas");
        const tooltip = document.getElementById("cosmosTooltip");
        const ctx = canvas.getContext("2d");

        if (!window._cosmosMilkyBgImg) {
          const img = new Image();
          img.src = "assets/media/cosmos-milkyway-bg.jpg";
          window._cosmosMilkyBgImg = img;
        }
        const milkyImg = window._cosmosMilkyBgImg;

        const STAR_COLORS = {
          scientist: "#93c5fd",
          breakthrough: "#34d399",
          concept: "#c084fc",
          milestone: "#fbbf24",
          impact: "#fb7185",
        };
        const PHI = 2.399963229728653;
        const GOLD_FRAC = 0.6180339887498949;
        const CYL_R = 236;
        const CYL_L = 2160;

        // Organic meandering "River of History" spine & variable elliptical channel
        function riverStateAt(x, tSec) {
          const u = Math.max(0, Math.min(1, (x + CYL_L / 2) / CYL_L));
          const breatheY = tSec ? Math.sin(tSec * 0.45 - u * 5.2) * 5.6 : 0;
          const breatheZ = tSec ? Math.cos(tSec * 0.36 - u * 4.4) * 4.5 : 0;
          const cy =
            Math.sin(u * Math.PI * 2.35 + 0.35) * 82 +
            Math.cos(u * Math.PI * 4.5 - 0.55) * 26 +
            breatheY;
          const cz =
            Math.cos(u * Math.PI * 2.05 - 0.45) * 74 +
            Math.sin(u * Math.PI * 3.8 + 0.65) * 22 +
            breatheZ;
          // Narrower ancient headwaters -> swelling broad modern delta + organic local swells
          const widthScale =
            0.54 +
            0.58 * Math.pow(u, 0.76) +
            0.11 * Math.sin(u * Math.PI * 5.6 + 0.3);
          const ry = CYL_R * widthScale * 0.76;
          const rz = CYL_R * widthScale * 1.12;
          return { u, cy, cz, ry, rz, widthScale };
        }

        // Horizontal era bands along X: antiquity at -L/2 (left) -> 21c at +L/2 (right)
        const eraWeights = erasUse.map((e) => Math.sqrt(nodes.filter((n) => n.era_id === e.id).length + 3));
        const totalW = eraWeights.reduce((a, b) => a + b, 0) || 1;
        const eraBands = new Map();
        let curLeft = -CYL_L / 2;
        erasUse.forEach((era, idx) => {
          const spanW = (eraWeights[idx] / totalW) * CYL_L;
          const leftX = curLeft;
          const rightX = curLeft + spanW;
          curLeft = rightX;
          const eraNodes = nodes.filter((n) => n.era_id === era.id);
          const uniqYears = Array.from(new Set(eraNodes.map((n) => n.year))).sort((a, b) => a - b);
          eraBands.set(era.id, {
            era,
            leftX,
            rightX,
            midX: (leftX + rightX) / 2,
            spanW,
            uniqYears,
          });
        });

        function starXForNode(n) {
          const band = eraBands.get(n.era_id);
          if (!band) return 0;
          const startY = band.era.start_year;
          const endY = band.era.end_year;
          const span = Math.max(1, endY - startY);
          const lin = Math.max(0, Math.min(1, (n.year - startY) / span));
          const ys = band.uniqYears;
          let r = lin;
          if (ys.length > 1) {
            const idx = ys.indexOf(n.year);
            const rank = idx >= 0 ? (idx + 0.5) / ys.length : lin;
            r = 0.55 * rank + 0.45 * lin;
          } else if (ys.length === 1) {
            r = 0.5;
          }
          const pad = Math.min(16, band.spanW * 0.14);
          return band.leftX + pad + r * Math.max(10, band.spanW - pad * 2);
        }

        // Organic 3D river distribution:
        // - All-Science mode: 6 interwoven helical currents across full 360 deg
        // - Single-Discipline mode: full 360 deg golden-angle phyllotaxis with organic volumetric depth
        const sortedNodes = [...nodes].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
        const discAllMode = state.disciplineId === "all" && ACTIVE_DISCIPLINES.length >= 2;
        const activeDiscIds = ACTIVE_DISCIPLINES.map((d) => d.id);
        const discIndexMap = new Map(activeDiscIds.map((id, i) => [id, i]));
        const discSectorSpan = (Math.PI * 2) / Math.max(1, activeDiscIds.length);
        const kindPhase = { scientist: 0.0, breakthrough: 1.25, concept: 2.51, milestone: 3.77, impact: 5.03 };

        const stars = [];
        const starById = new Map();
        const yearBucketSeen = new Map();
        const discSeen = new Map();
        const kindSeen = new Map();
        let polySeen = 0;

        sortedNodes.forEach((n, idx) => {
          const rawX = starXForNode(n);
          const h1 = Math.sin((idx + 1) * 19.31 + 3.7) * 43758.5453;
          const noise1 = h1 - Math.floor(h1);
          const h2 = Math.sin((idx + 1) * 47.17 + 11.3) * 24634.6345;
          const noise2 = h2 - Math.floor(h2);
          const band = eraBands.get(n.era_id);
          const x = band
            ? Math.max(band.leftX + 6, Math.min(band.rightX - 6, rawX + (noise2 - 0.5) * 12))
            : rawX;

          const xKey = `${n.era_id}:${Math.round(x / 16)}`;
          const slot = yearBucketSeen.get(xKey) || 0;
          yearBucketSeen.set(xKey, slot + 1);

          const xNorm = Math.max(0, Math.min(1, (x + CYL_L / 2) / CYL_L));
          const helicalTwist = xNorm * Math.PI * 1.25;
          const isPoly = (n.disciplines && n.disciplines.length > 1) || false;
          const discKey = n.primary_discipline || activeDiscIds[0] || "physics";
          const dIdx = discSeen.get(discKey) || 0;
          discSeen.set(discKey, dIdx + 1);
          const kIdx = kindSeen.get(n.node_kind) || 0;
          kindSeen.set(n.node_kind, kIdx + 1);

          let theta;
          if (discAllMode) {
            const bandIdx = discIndexMap.has(discKey) ? discIndexMap.get(discKey) : (idx % Math.max(1, activeDiscIds.length));
            const armCenter = bandIdx * discSectorSpan + helicalTwist;
            if (isPoly) {
              const pFrac = ((polySeen * GOLD_FRAC) % 1) - 0.5;
              polySeen += 1;
              theta = armCenter + discSectorSpan * 0.5 + pFrac * (discSectorSpan * 0.42);
            } else {
              const frac = ((dIdx * GOLD_FRAC + slot * 0.17) % 1) - 0.5;
              theta = armCenter + frac * (discSectorSpan * 0.92);
            }
          } else {
            const basePhase = kindPhase[n.node_kind] || 0;
            theta = basePhase + kIdx * PHI + helicalTwist * 0.72 + (slot % 3) * 0.11;
          }
          theta += (noise2 - 0.5) * 0.16;
          theta = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

          const tier = n.importance_tier || 3;
          const isSci = n.node_kind === "scientist";
          const isAux = n.node_kind === "milestone" || n.node_kind === "impact";
          // Organic volumetric depth inside the river channel (no hard cylindrical boundary wall)
          const radialFrac = isPoly
            ? 0.92 + noise1 * 0.24
            : isSci
              ? (tier === 1 ? 0.74 + noise1 * 0.34 : tier === 2 ? 0.56 + noise1 * 0.38 : 0.42 + noise1 * 0.40)
              : isAux
                ? 0.22 + noise1 * 0.46
                : 0.36 + noise1 * 0.46;
          const color = STAR_COLORS[n.node_kind] || "#93c5fd";
          const discMeta = DISC_MAP.get(discKey);
          const haloTint = discAllMode && discMeta?.color ? discMeta.color : "#60a5fa";
          const baseRadius = isSci
            ? (tier === 1 ? 6.8 : tier === 2 ? 4.8 : 3.4)
            : isAux
              ? (tier <= 2 ? 2.9 : 1.9)
              : (tier === 1 ? 4.5 : tier === 2 ? 3.3 : 2.3);

          const star = {
            node: n,
            x,
            theta,
            radialFrac,
            color,
            haloTint,
            tier,
            isSci,
            isAux,
            isPoly,
            baseRadius,
            wx: x,
            wy: 0,
            wz: 0,
            sx: 0,
            sy: 0,
            zDepth: 9999,
            sr: 3,
            visible: false,
            twinklePhase: (idx * 1.37) % (Math.PI * 2),
          };
          stars.push(star);
          starById.set(n.id, star);
        });

        // Animated flowing stardust motes drifting continuously left -> right along the river current
        const riverMotes = Array.from({ length: 120 }, (_, i) => {
          const h1 = (Math.sin((i + 1) * 31.7 + 4.1) * 43758.5453) % 1;
          const h2 = (Math.sin((i + 1) * 73.1 + 9.2) * 24634.6345) % 1;
          const h3 = (Math.sin((i + 1) * 53.9 + 1.7) * 19283.4712) % 1;
          return {
            u0: h1 - Math.floor(h1),
            speed: 0.008 + (h2 - Math.floor(h2)) * 0.013,
            theta: (i * PHI) % (Math.PI * 2),
            radialFrac: 0.16 + (h3 - Math.floor(h3)) * 0.92,
            size: i % 6 === 0 ? 1.8 : 1.05,
            alpha: 0.22 + (i % 5) * 0.07,
            tint: i % 4 === 0 ? "#7dd3fc" : i % 4 === 1 ? "#c4b5fd" : i % 4 === 2 ? "#fef08a" : "#e0f2fe",
          };
        });

        const starEdges = edges
          .map((e) => ({
            edge: e,
            a: starById.get(e.source),
            b: starById.get(e.target),
            rel: REL_MAP.get(e.relation_type),
          }))
          .filter((item) => item.a && item.b && item.rel)
          .map((item) => ({
            ...item,
            isCross: item.a.node.primary_discipline !== item.b.node.primary_discipline,
          }));

        // Foreground fine dust sparkles for depth parallax over Milky Way image
        const bgDust = Array.from({ length: 180 }, (_, i) => {
          const hx = (Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
          const hy = (Math.sin((i + 1) * 78.233 + 19.19) * 24634.6345) % 1;
          const hz = (Math.sin((i + 1) * 39.425 + 7.13) * 19283.4712) % 1;
          return {
            x: ((hx - Math.floor(hx)) - 0.5) * 2600,
            y: ((hy - Math.floor(hy)) - 0.5) * 1400,
            z: ((hz - Math.floor(hz)) - 0.5) * 800,
            size: i % 9 === 0 ? 1.5 : 0.9,
            alpha: 0.28 + ((i * 7) % 10) * 0.05,
            phase: i * 0.43,
            tint: i % 5 === 0 ? "#bae6fd" : i % 7 === 0 ? "#fef08a" : "#ffffff",
          };
        });

        // Default oblique horizontal perspective (left ancient -> right 21c, panoramic elongated river)
        const defaultDist = isMobileLayout() ? 1680 : 1360;
        let cylSpin = 0.25;
        let camYaw = -0.26;
        let camPitch = 0.20;
        let camDist = defaultDist;
        let camTargetX = 0;
        let velSpin = 0;
        let velYaw = 0;
        let flyTarget = null;

        let hoveredStar = null;
        let dragging = false;
        let dragMoved = 0;
        let lastPx = 0;
        let lastPy = 0;
        let pinchDist = 0;

        let width = 900;
        let height = 600;
        function resize() {
          const rect = stage.getBoundingClientRect();
          width = Math.max(320, rect.width || window.innerWidth);
          height = Math.max(320, rect.height || 560);
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        function projectPoint(px, py, pz, cosY, sinY, cosP, sinP, fov, cx, cy, targetX) {
          const wx = px - targetX;
          const x1 = wx * cosY - pz * sinY;
          const z1 = wx * sinY + pz * cosY;
          const y2 = py * cosP - z1 * sinP;
          const z2 = py * sinP + z1 * cosP;
          const depth = camDist + z2;
          if (depth < 80) return null;
          const sc = fov / depth;
          return { x: cx + x1 * sc, y: cy + y2 * sc, z2, depth, sc };
        }

        function drawCrossSectionRing3D(xPos, tSec, scaleMult, cosY, sinY, cosP, sinP, fov, cx, cy, frontStyle, backStyle, frontLW, backLW) {
          const rs = riverStateAt(xPos, tSec);
          const ry = rs.ry * scaleMult;
          const rz = rs.rz * scaleMult;
          const segs = 48;
          for (let i = 0; i < segs; i++) {
            const a0 = (i / segs) * Math.PI * 2;
            const a1 = ((i + 1) / segs) * Math.PI * 2;
            const w0 = 1 + 0.045 * Math.sin(a0 * 3 + tSec * 1.2);
            const w1 = 1 + 0.045 * Math.sin(a1 * 3 + tSec * 1.2);
            const p0 = projectPoint(xPos, rs.cy + ry * w0 * Math.sin(a0), rs.cz + rz * w0 * Math.cos(a0), cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            const p1 = projectPoint(xPos, rs.cy + ry * w1 * Math.sin(a1), rs.cz + rz * w1 * Math.cos(a1), cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            if (!p0 || !p1) continue;
            const isFront = (p0.z2 + p1.z2) * 0.5 < 15;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.strokeStyle = isFront ? frontStyle : backStyle;
            ctx.lineWidth = isFront ? frontLW : backLW;
            ctx.stroke();
          }
        }

        function updateTooltipForStar(star, clientX, clientY) {
          if (!star || dragging) {
            tooltip.classList.remove("open");
            return;
          }
          const n = star.node;
          const k = KIND_MAP.get(n.node_kind);
          const disc = DISC_MAP.get(n.primary_discipline);
          const thumbHtml = n.thumb
            ? `<img class="cosmos-tt-thumb ${n.thumb.type === "diagram" ? "diag" : ""}" src="${escapeHtml(n.thumb.src)}" alt="${escapeHtml(n.title)}" />`
            : "";
          tooltip.innerHTML = `
            <div class="cosmos-tt-head">
              ${thumbHtml}
              <div style="min-width:0;flex:1;">
                <div class="cosmos-tt-meta">
                  <span>${escapeHtml(locShortYear(n))}</span>
                  <span>·</span>
                  <span>${escapeHtml(locDiscLabel(disc))}</span>
                  <span>·</span>
                  <span style="color:${star.isSci ? "#fef08a" : star.color};font-weight:700;">${escapeHtml(locKindLabel(k))}</span>
                </div>
                <div class="cosmos-tt-title">${escapeHtml(locTitle(n))}</div>
                <div class="cosmos-tt-en">${escapeHtml(locSubTitle(n))}</div>
              </div>
            </div>
            <div class="cosmos-tt-summary">${escapeHtml(locSummary(n))}</div>
            <div class="cosmos-tt-foot">
              <span>${n.degree} ${escapeHtml(t("cosmosLinks"))}</span>
              <span>${escapeHtml(t("cosmosClickDetail"))}</span>
            </div>
          `;
          const rect = stage.getBoundingClientRect();
          const tw = 304;
          const th = 166;
          const maxRight = state.cosmosDrawerOpen && !isMobileLayout()
            ? Math.max(tw + 24, width - (drawerEl.offsetWidth || 440) - 14)
            : width - 12;
          let tx = (clientX ? clientX - rect.left : star.sx) + 18;
          let ty = (clientY ? clientY - rect.top : star.sy) - 24;
          if (tx + tw > maxRight) tx = Math.max(12, (clientX ? clientX - rect.left : star.sx) - tw - 18);
          if (tx + tw > maxRight) tx = Math.max(12, maxRight - tw);
          if (ty + th + 12 > height) ty = Math.max(12, height - th - 14);
          if (ty < 48) ty = 48;
          tooltip.style.left = tx + "px";
          tooltip.style.top = ty + "px";
          tooltip.classList.add("open");
        }

        function flyToStar(star, openDist) {
          if (!star) return;
          let desiredSpin = Math.PI - star.theta;
          while (desiredSpin - cylSpin > Math.PI) desiredSpin -= Math.PI * 2;
          while (desiredSpin - cylSpin < -Math.PI) desiredSpin += Math.PI * 2;
          flyTarget = {
            spin: desiredSpin,
            yaw: -0.20,
            pitch: 0.16,
            targetX: star.x * 0.85,
            dist: openDist || (isMobileLayout() ? 1040 : 760),
          };
          velSpin = 0;
          velYaw = 0;
        }

        window._cosmosFocusNode = (nid) => {
          const st = starById.get(nid);
          if (st) flyToStar(st);
        };

        const eraRailEls = Array.from(document.querySelectorAll("[data-cosmos-era]"));
        function syncActiveEraRail() {
          let bestId = null;
          let bestDiff = Infinity;
          eraBands.forEach((b, id) => {
            const d = Math.abs(b.midX - camTargetX);
            if (d < bestDiff) {
              bestDiff = d;
              bestId = id;
            }
          });
          eraRailEls.forEach((el) => el.classList.toggle("active", el.dataset.cosmosEra === bestId));
        }

        const btnOrbit = document.getElementById("btnCosmosOrbit");
        const btnEdges = document.getElementById("btnCosmosEdges");
        const btnLabels = document.getElementById("btnCosmosLabels");
        const btnReset = document.getElementById("btnCosmosReset");

        const labelModeTexts = { minimal: t("cosmosLabelsMinimal"), core: t("cosmosLabelsCore"), off: t("cosmosLabelsOff") };
        btnLabels.textContent = labelModeTexts[state.cosmosLabelMode] || "标签: 精简";

        btnOrbit.addEventListener("click", () => {
          state.cosmosAutoRotate = !state.cosmosAutoRotate;
          btnOrbit.classList.toggle("active", state.cosmosAutoRotate);
        });
        btnEdges.addEventListener("click", () => {
          state.cosmosShowEdges = !state.cosmosShowEdges;
          btnEdges.classList.toggle("active", state.cosmosShowEdges);
        });
        btnLabels.addEventListener("click", () => {
          const order = ["minimal", "core", "off"];
          state.cosmosLabelMode = order[(order.indexOf(state.cosmosLabelMode) + 1) % order.length];
          btnLabels.textContent = labelModeTexts[state.cosmosLabelMode];
        });
        btnReset.addEventListener("click", () => {
          flyTarget = { spin: 0.25, yaw: -0.26, pitch: 0.20, targetX: 0, dist: defaultDist };
        });

        eraRailEls.forEach((btn) => {
          btn.addEventListener("click", () => {
            const band = eraBands.get(btn.dataset.cosmosEra);
            if (!band) return;
            flyTarget = {
              spin: cylSpin,
              yaw: -0.18,
              pitch: 0.16,
              targetX: band.midX,
              dist: isMobileLayout() ? 1080 : 800,
            };
          });
        });

        function hitTestStar(mx, my) {
          let best = null;
          let bestScore = Infinity;
          for (let i = stars.length - 1; i >= 0; i--) {
            const s = stars[i];
            if (!s.visible) continue;
            const d = Math.hypot(s.sx - mx, s.sy - my);
            const hitR = Math.max(15, s.sr * 2.5);
            if (d <= hitR && d < bestScore) {
              best = s;
              bestScore = d;
              if (d < 8) break;
            }
          }
          return best;
        }

        // Pointer & Touch gestures: vertical rolls the barrel, horizontal shifts oblique angle (Shift pans X)
        canvas.addEventListener("pointerdown", (ev) => {
          if (ev.button !== 0 && ev.pointerType === "mouse") return;
          dragging = true;
          dragMoved = 0;
          lastPx = ev.clientX;
          lastPy = ev.clientY;
          flyTarget = null;
          velSpin = 0;
          velYaw = 0;
          canvas.classList.add("dragging");
          tooltip.classList.remove("open");
          try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
        });

        canvas.addEventListener("pointermove", (ev) => {
          const rect = canvas.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          if (dragging) {
            const dx = ev.clientX - lastPx;
            const dy = ev.clientY - lastPy;
            lastPx = ev.clientX;
            lastPy = ev.clientY;
            dragMoved += Math.hypot(dx, dy);
            if (ev.shiftKey) {
              camTargetX = Math.max(-CYL_L * 0.48, Math.min(CYL_L * 0.48, camTargetX - dx * 1.35));
            } else {
              const dSpin = dy * 0.0062;
              const dYaw = dx * 0.0046;
              cylSpin += dSpin;
              camYaw = Math.max(-0.92, Math.min(0.92, camYaw + dYaw));
              velSpin = dSpin;
              velYaw = dYaw;
            }
            return;
          }
          const hit = hitTestStar(mx, my);
          hoveredStar = hit;
          canvas.style.cursor = hit ? "pointer" : "grab";
          updateTooltipForStar(hit, ev.clientX, ev.clientY);
        });

        canvas.addEventListener("pointerup", (ev) => {
          if (!dragging) return;
          dragging = false;
          canvas.classList.remove("dragging");
          try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
          if (dragMoved < 6) {
            const rect = canvas.getBoundingClientRect();
            const hit = hitTestStar(ev.clientX - rect.left, ev.clientY - rect.top);
            if (hit) {
              tooltip.classList.remove("open");
              selectNode(hit.node.id);
              flyToStar(hit);
            } else if (state.cosmosDrawerOpen) {
              closeMobileDrawer();
            }
          }
        });

        canvas.addEventListener("pointerleave", () => {
          hoveredStar = null;
          tooltip.classList.remove("open");
        });

        canvas.addEventListener(
          "wheel",
          (ev) => {
            ev.preventDefault();
            flyTarget = null;
            if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
              const delta = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
              camTargetX = Math.max(-CYL_L * 0.48, Math.min(CYL_L * 0.48, camTargetX + delta * 0.85));
            } else {
              camDist = Math.max(400, Math.min(2450, camDist + ev.deltaY * 0.85));
            }
          },
          { passive: false }
        );

        canvas.addEventListener(
          "touchstart",
          (ev) => {
            if (ev.touches.length === 2) {
              pinchDist = Math.hypot(
                ev.touches[0].clientX - ev.touches[1].clientX,
                ev.touches[0].clientY - ev.touches[1].clientY
              );
              flyTarget = null;
            }
          },
          { passive: true }
        );
        canvas.addEventListener(
          "touchmove",
          (ev) => {
            if (ev.touches.length === 2) {
              ev.preventDefault();
              const d = Math.hypot(
                ev.touches[0].clientX - ev.touches[1].clientX,
                ev.touches[0].clientY - ev.touches[1].clientY
              );
              if (pinchDist > 0) {
                camDist = Math.max(400, Math.min(2450, camDist - (d - pinchDist) * 1.6));
              }
              pinchDist = d;
            }
          },
          { passive: false }
        );

        if (state.selectedId && starById.has(state.selectedId)) {
          const st = starById.get(state.selectedId);
          cylSpin = Math.PI - st.theta;
          camTargetX = st.x * 0.75;
        }

        const startMs = performance.now();
        function drawFrame(nowMs) {
          if (state.mainView !== "cosmos" || !document.getElementById("cosmosCanvas")) {
            cosmosAnimId = null;
            return;
          }

          const tSec = (nowMs - startMs) * 0.001;

          if (flyTarget) {
            cylSpin += (flyTarget.spin - cylSpin) * 0.1;
            camYaw += (flyTarget.yaw - camYaw) * 0.1;
            camPitch += (flyTarget.pitch - camPitch) * 0.1;
            camTargetX += (flyTarget.targetX - camTargetX) * 0.1;
            camDist += (flyTarget.dist - camDist) * 0.1;
            if (
              Math.abs(flyTarget.spin - cylSpin) < 0.003 &&
              Math.abs(flyTarget.targetX - camTargetX) < 1 &&
              Math.abs(flyTarget.dist - camDist) < 2
            ) {
              flyTarget = null;
            }
          } else if (!dragging) {
            if (Math.abs(velSpin) > 0.0001 || Math.abs(velYaw) > 0.0001) {
              cylSpin += velSpin;
              camYaw = Math.max(-0.92, Math.min(0.92, camYaw + velYaw));
              velSpin *= 0.92;
              velYaw *= 0.92;
            } else if (state.cosmosAutoRotate && !hoveredStar) {
              cylSpin += 0.0019;
            }
          }
          syncActiveEraRail();

          const cx = width * 0.5;
          const cy = height * 0.5;
          const fov = Math.min(width, height) * 0.96;
          const cosY = Math.cos(camYaw);
          const sinY = Math.sin(camYaw);
          const cosP = Math.cos(camPitch);
          const sinP = Math.sin(camPitch);

          // 1) Photorealistic Milky Way Background Image + Contrast Vignette
          ctx.fillStyle = "#020510";
          ctx.fillRect(0, 0, width, height);
          if (milkyImg && milkyImg.complete && milkyImg.naturalWidth > 0) {
            const iw = milkyImg.naturalWidth;
            const ih = milkyImg.naturalHeight;
            const sc = Math.max(width / iw, height / ih) * 1.12;
            const dw = iw * sc;
            const dh = ih * sc;
            const slackX = (dw - width) * 0.5;
            const slackY = (dh - height) * 0.5;
            const pxShift = Math.max(-slackX, Math.min(slackX, -camYaw * 48 - (camTargetX / CYL_L) * 44));
            const pyShift = Math.max(-slackY, Math.min(slackY, (cylSpin % (Math.PI * 2)) * 4 + camPitch * 28));
            const dx = (width - dw) * 0.5 + pxShift;
            const dy = (height - dh) * 0.5 + pyShift;
            ctx.drawImage(milkyImg, dx, dy, dw, dh);

            const scrim = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.15, cx, cy, Math.max(width, height) * 0.78);
            scrim.addColorStop(0, "rgba(2, 6, 20, 0.22)");
            scrim.addColorStop(1, "rgba(2, 5, 16, 0.58)");
            ctx.fillStyle = scrim;
            ctx.fillRect(0, 0, width, height);
          }

          // Subtle twinkling dust parallax
          for (let i = 0; i < bgDust.length; i++) {
            const d = bgDust[i];
            const sx = cx + ((d.x - camTargetX * 0.15 - camYaw * 160) % (width * 1.4));
            const sy = cy + ((d.y - Math.sin(cylSpin * 0.25) * 90) % (height * 1.2));
            if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
            ctx.globalAlpha = d.alpha * (0.65 + 0.35 * Math.sin(tSec * 1.5 + d.phase));
            ctx.fillStyle = d.tint;
            ctx.beginPath();
            ctx.arc(sx, sy, d.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // 2) Flowing Organic "River of History" Nebula Glow, Streamline Ribbons & Drifting Motes
          // 2A) Volumetric soft nebula riverbed mist along the meandering centerline
          const nebulaSteps = 32;
          for (let i = 0; i <= nebulaSteps; i++) {
            const u = i / nebulaSteps;
            const nx = -CYL_L / 2 + u * CYL_L;
            const rs = riverStateAt(nx, tSec);
            const np = projectPoint(nx, rs.cy, rs.cz, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            if (!np) continue;
            const cloudR = Math.max(24, rs.ry * np.sc * 1.45);
            if (!Number.isFinite(cloudR) || cloudR > Math.max(width, height) * 1.2) continue;
            const ng = ctx.createRadialGradient(np.x, np.y, 0, np.x, np.y, cloudR);
            const warmShift = i % 3 === 0 ? "rgba(99, 102, 241, 0.048)" : i % 3 === 1 ? "rgba(56, 189, 248, 0.044)" : "rgba(139, 92, 246, 0.036)";
            ng.addColorStop(0, warmShift);
            ng.addColorStop(0.55, "rgba(30, 58, 138, 0.022)");
            ng.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = ng;
            ctx.beginPath();
            ctx.arc(np.x, np.y, cloudR, 0, Math.PI * 2);
            ctx.fill();
          }

          // 2B) 7 organic meandering streamline ribbons flowing left (ancient) -> right (modern)
          const streamSegs = 64;
          for (let sIdx = 0; sIdx < 7; sIdx++) {
            const baseAng = (sIdx / 7) * Math.PI * 2;
            const radFrac = 0.36 + (sIdx % 4) * 0.19;
            const twistRate = 1.2 + (sIdx % 3) * 0.35;
            const pts = [];
            for (let k = 0; k <= streamSegs; k++) {
              const u = k / streamSegs;
              const sx3 = -CYL_L / 2 + u * CYL_L;
              const rs = riverStateAt(sx3, tSec);
              const ang = baseAng + u * Math.PI * twistRate + cylSpin + Math.sin(u * Math.PI * 3.5 + sIdx) * 0.22;
              const sy3 = rs.cy + rs.ry * radFrac * Math.sin(ang);
              const sz3 = rs.cz + rs.rz * radFrac * Math.cos(ang);
              const pp = projectPoint(sx3, sy3, sz3, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
              if (pp) pts.push(pp);
            }
            if (pts.length < 3) continue;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let k = 1; k < pts.length; k++) {
              ctx.lineTo(pts[k].x, pts[k].y);
            }
            const isPulseRibbon = sIdx % 2 === 0;
            ctx.strokeStyle = isPulseRibbon ? "rgba(125, 211, 252, 0.11)" : "rgba(167, 139, 250, 0.08)";
            ctx.lineWidth = isPulseRibbon ? 1.1 : 0.85;
            ctx.stroke();

            // Subtle animated luminous current gliding forward along time
            if (sIdx < 3) {
              ctx.strokeStyle = sIdx === 0 ? "rgba(186, 230, 253, 0.24)" : "rgba(196, 181, 253, 0.18)";
              ctx.lineWidth = 1.3;
              ctx.setLineDash([24, 96]);
              ctx.lineDashOffset = -(tSec * (28 + sIdx * 9) + sIdx * 40);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.restore();
          }

          // 2C) Animated drifting stardust motes flowing continuously along the river current
          for (let i = 0; i < riverMotes.length; i++) {
            const m = riverMotes[i];
            const u = (m.u0 + tSec * m.speed) % 1;
            const mx3 = -CYL_L / 2 + u * CYL_L;
            const rs = riverStateAt(mx3, tSec);
            const ang = m.theta + u * Math.PI * 1.2 + cylSpin;
            const my3 = rs.cy + rs.ry * m.radialFrac * Math.sin(ang);
            const mz3 = rs.cz + rs.rz * m.radialFrac * Math.cos(ang);
            const mp = projectPoint(mx3, my3, mz3, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            if (!mp || mp.x < -20 || mp.x > width + 20 || mp.y < -20 || mp.y > height + 20) continue;

            const fadeEdge = Math.min(1, u * 10, (1 - u) * 10);
            const depthFade = mp.z2 < 0 ? 1 : Math.max(0.25, 1 - mp.z2 / (CYL_R * 2.2));
            const alpha = m.alpha * fadeEdge * depthFade;
            if (alpha <= 0.02) continue;

            // Delicate trailing streak showing left -> right flow
            const uPrev = Math.max(0, u - 0.009);
            const px3 = -CYL_L / 2 + uPrev * CYL_L;
            const rsPrev = riverStateAt(px3, tSec);
            const angPrev = m.theta + uPrev * Math.PI * 1.2 + cylSpin;
            const pp = projectPoint(
              px3,
              rsPrev.cy + rsPrev.ry * m.radialFrac * Math.sin(angPrev),
              rsPrev.cz + rsPrev.rz * m.radialFrac * Math.cos(angPrev),
              cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX
            );
            ctx.save();
            ctx.globalAlpha = alpha;
            if (pp) {
              ctx.strokeStyle = m.tint;
              ctx.lineWidth = Math.max(0.6, m.size * mp.sc * 0.7);
              ctx.beginPath();
              ctx.moveTo(pp.x, pp.y);
              ctx.lineTo(mp.x, mp.y);
              ctx.stroke();
            }
            ctx.fillStyle = m.tint;
            ctx.beginPath();
            ctx.arc(mp.x, mp.y, Math.max(0.6, m.size * mp.sc), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Floating Organic Era Crest Labels perched gently above the meandering river
          const bandArr = Array.from(eraBands.values());
          let lastEraLabelRight = -Infinity;
          bandArr.forEach((b) => {
            const rsMid = riverStateAt(b.midX, tSec);
            const topPos = projectPoint(b.midX, rsMid.cy - rsMid.ry * 0.96 - 22, rsMid.cz - 24, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            if (topPos && topPos.x > 16 && topPos.x < width - 16) {
              const lblTxt = shortEraLabel(b.era, state.disciplineId);
              ctx.font = "600 10.5px -apple-system, BlinkMacSystemFont, sans-serif";
              const tw = ctx.measureText(lblTxt).width;
              const lx = topPos.x - tw * 0.5;
              if (lx >= 16 && topPos.x + tw * 0.5 <= width - 16 && lx >= lastEraLabelRight + 10) {
                lastEraLabelRight = topPos.x + tw * 0.5;
                ctx.fillStyle = "rgba(186, 230, 253, 0.76)";
                ctx.textAlign = "center";
                ctx.textBaseline = "bottom";
                ctx.fillText(lblTxt, topPos.x, topPos.y);
              }
            }
          });

          // 3) Compute current 3D organic river coords and project stars back-to-front
          const projStars = [];
          stars.forEach((s) => {
            const rs = riverStateAt(s.x, tSec);
            const ang = s.theta + cylSpin;
            s.wy = rs.cy + rs.ry * s.radialFrac * Math.sin(ang);
            s.wz = rs.cz + rs.rz * s.radialFrac * Math.cos(ang);
            const p = projectPoint(s.wx, s.wy, s.wz, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            if (!p) {
              s.visible = false;
              return;
            }
            s.sx = p.x;
            s.sy = p.y;
            s.zDepth = p.z2;
            s.sr = Math.max(1.8, (s.baseRadius || 3) * p.sc);
            s.visible = Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(s.sr) && p.x > -40 && p.x < width + 40 && p.y > -40 && p.y < height + 40;
            projStars.push(s);
          });
          projStars.sort((a, b) => b.zDepth - a.zDepth);

          const focusStar = hoveredStar || (state.selectedId && starById.get(state.selectedId)) || null;
          const neighborIds = new Set();
          if (focusStar) {
            neighborIds.add(focusStar.node.id);
            starEdges.forEach((item) => {
              if (item.a === focusStar) neighborIds.add(item.b.node.id);
              else if (item.b === focusStar) neighborIds.add(item.a.node.id);
            });
          }

          // Highlight Active Organic Cross-Section Wave Ring ("同年代星潮")
          if (focusStar) {
            const rsFoc = riverStateAt(focusStar.x, tSec);
            drawCrossSectionRing3D(
              focusStar.x,
              tSec,
              1.06,
              cosY,
              sinY,
              cosP,
              sinP,
              fov,
              cx,
              cy,
              "rgba(251, 191, 36, 0.82)",
              "rgba(251, 191, 36, 0.22)",
              1.8,
              1.0
            );
            const crest = projectPoint(focusStar.x, rsFoc.cy - rsFoc.ry * 1.06 - 30, rsFoc.cz - 20, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
            if (crest) {
              const yrTxt = `${locShortYear(focusStar.node)} · ${t("cosmosWave")}`;
              ctx.font = "600 10.5px -apple-system, BlinkMacSystemFont, sans-serif";
              const tw = ctx.measureText(yrTxt).width + 14;
              const bx = Math.max(10, Math.min(width - tw - 10, crest.x - tw / 2));
              const by = Math.max(46, crest.y - 10);
              ctx.fillStyle = "rgba(9, 17, 40, 0.88)";
              ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.roundRect(bx, by, tw, 20, 6);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#fde68a";
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillText(yrTxt, bx + 7, by + 10);
            }
          }

          // 4) Draw 3D Curved Constellation Filaments following the river flow
          if (state.cosmosShowEdges) {
            starEdges.forEach((item) => {
              const { a, b, rel, isCross } = item;
              if (!a.visible && !b.visible) return;
              const isFocusEdge = focusStar && (a === focusStar || b === focusStar);
              if (!focusStar && !isCross && (a.tier > 1 || b.tier > 1)) return;
              if (focusStar && !isFocusEdge && !isCross && (a.tier > 1 || b.tier > 1)) return;

              const mx3 = (a.wx + b.wx) * 0.5;
              const rsMid = riverStateAt(mx3, tSec);
              const dyMid = (a.wy + b.wy) * 0.5 - rsMid.cy;
              const dzMid = (a.wz + b.wz) * 0.5 - rsMid.cz;
              const bow = isCross ? 0.45 : 1.18;
              const my3 = rsMid.cy + dyMid * bow;
              const mz3 = rsMid.cz + dzMid * bow;
              const mp = projectPoint(mx3, my3, mz3, cosY, sinY, cosP, sinP, fov, cx, cy, camTargetX);
              if (!mp) return;

              ctx.save();
              ctx.beginPath();
              ctx.moveTo(a.sx, a.sy);
              ctx.quadraticCurveTo(mp.x, mp.y, b.sx, b.sy);
              const strokeCol = isCross ? "#fbbf24" : rel.color;
              if (isFocusEdge) {
                ctx.strokeStyle = strokeCol;
                ctx.globalAlpha = 0.90;
                ctx.lineWidth = 2.0;
                ctx.setLineDash([7, 5]);
                ctx.lineDashOffset = -tSec * 28;
              } else {
                ctx.strokeStyle = strokeCol;
                ctx.globalAlpha = focusStar ? 0.08 : (isCross ? 0.30 : 0.17);
                ctx.lineWidth = isCross ? 1.3 : 0.9;
                if (rel.dashed) ctx.setLineDash([4, 4]);
              }
              ctx.stroke();
              ctx.restore();
            });
          }

          // 5) Draw Luminous Stars (Scientists maximally bright with optical diffraction starbursts)
          const pendingLabels = [];
          projStars.forEach((s) => {
            if (!s.visible) return;
            const isFocus = focusStar === s;
            const isNeighbor = neighborIds.has(s.node.id);
            const frontFactor = s.zDepth < 0 ? 1.0 : Math.max(0.30, 1 - s.zDepth / (CYL_R * 1.5));
            const baseRoleAlpha = s.isSci ? 1.0 : s.isAux ? 0.64 : 0.86;
            const focusAlpha = focusStar ? (isFocus || isNeighbor ? 1.0 : 0.22) : frontFactor * baseRoleAlpha;
            const r = isFocus ? s.sr * 1.38 : s.sr;

            ctx.save();
            ctx.globalAlpha = focusAlpha;

            // Volumetric multi-stop star bloom (balanced corona + subtle discipline hue for Scientists)
            const haloMult = isFocus ? 4.4 : s.isSci ? (s.tier === 1 ? 3.6 : s.tier === 2 ? 2.8 : 2.3) : 2.4;
            const haloR = r * haloMult;
            if (!Number.isFinite(s.sx) || !Number.isFinite(s.sy) || !Number.isFinite(haloR) || haloR <= 0.25) {
              ctx.restore();
              return;
            }
            const g = ctx.createRadialGradient(s.sx, s.sy, 0.2, s.sx, s.sy, haloR);
            if (s.isSci) {
              g.addColorStop(0, "#ffffff");
              g.addColorStop(0.22, "rgba(224, 242, 254, 0.86)");
              g.addColorStop(0.52, (s.haloTint || "#60a5fa") + "42");
              g.addColorStop(1, "rgba(0,0,0,0)");
            } else {
              g.addColorStop(0, s.color);
              g.addColorStop(0.38, s.color + "55");
              g.addColorStop(1, "rgba(0,0,0,0)");
            }
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(s.sx, s.sy, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Diffraction spikes: 8-point starburst for focus & front-facing L1 scientists, subtle 4-point glint for front L2
            const showL1Spike = s.isSci && s.tier === 1 && s.zDepth < 40;
            const showL2Spike = s.isSci && s.tier === 2 && s.zDepth < -10;
            if (isFocus || showL1Spike || showL2Spike) {
              const pulse = 0.92 + 0.08 * Math.sin(tSec * 2.1 + s.twinklePhase);
              const spikeLen = r * (isFocus ? 4.4 : showL1Spike ? 3.4 : 2.1) * pulse;
              ctx.globalAlpha = focusAlpha * (isFocus ? 0.95 : showL1Spike ? 0.80 : 0.52);
              ctx.strokeStyle = s.isSci ? "#e0f2fe" : s.color;
              ctx.lineWidth = isFocus ? 1.5 : (showL1Spike ? 1.15 : 0.8);
              ctx.beginPath();
              ctx.moveTo(s.sx - spikeLen, s.sy);
              ctx.lineTo(s.sx + spikeLen, s.sy);
              ctx.moveTo(s.sx, s.sy - spikeLen);
              ctx.lineTo(s.sx, s.sy + spikeLen);
              ctx.stroke();

              // Diagonal secondary diffraction rays for focused & front-facing L1 scientist beacons
              if (isFocus || showL1Spike) {
                const diag = spikeLen * 0.54;
                ctx.globalAlpha = focusAlpha * 0.58;
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.moveTo(s.sx - diag, s.sy - diag);
                ctx.lineTo(s.sx + diag, s.sy + diag);
                ctx.moveTo(s.sx - diag, s.sy + diag);
                ctx.lineTo(s.sx + diag, s.sy - diag);
                ctx.stroke();
              }
              ctx.globalAlpha = focusAlpha;
            }

            // Polymath orbital ring
            if (s.isPoly) {
              ctx.strokeStyle = "#fde68a";
              ctx.lineWidth = 1.15;
              ctx.beginPath();
              ctx.arc(s.sx, s.sy, r + 3.4, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Star core
            ctx.fillStyle = s.isSci ? "#dbeafe" : s.color;
            ctx.beginPath();
            ctx.arc(s.sx, s.sy, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = s.isSci && s.tier === 1 ? "#fef9c3" : "#ffffff";
            ctx.beginPath();
            ctx.arc(s.sx, s.sy, Math.max(1.3, r * (s.isSci ? 0.62 : 0.45)), 0, Math.PI * 2);
            ctx.fill();

            // Target reticle for active focused/selected star
            if (isFocus) {
              const retR = r + 7 + Math.sin(tSec * 4) * 1.5;
              ctx.strokeStyle = "#fde68a";
              ctx.lineWidth = 1.7;
              ctx.beginPath();
              ctx.arc(s.sx, s.sy, retR, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Queue labels prioritizing focus -> neighbors -> L1 Scientists -> L1 others
            let prio = 0;
            if (isFocus) prio = 4;
            else if (isNeighbor) prio = 3;
            else if (state.cosmosLabelMode === "minimal" && s.tier === 1 && s.zDepth < 45) prio = s.isSci ? 2 : 1;
            else if (state.cosmosLabelMode === "core" && s.tier <= 2 && s.zDepth < 25) prio = s.isSci ? 2 : 1;

            if (prio > 0) {
              pendingLabels.push({ s, r, prio, isFocus });
            }
            ctx.restore();
          });

          // Draw non-overlapping labels sorted by priority
          pendingLabels.sort((a, b) => b.prio - a.prio || a.s.zDepth - b.s.zDepth);
          const drawnLabelBoxes = [];
          pendingLabels.forEach(({ s, r, isFocus }) => {
            ctx.save();
            ctx.font = isFocus
              ? "700 12px -apple-system, BlinkMacSystemFont, sans-serif"
              : s.isSci
                ? "600 11px -apple-system, BlinkMacSystemFont, sans-serif"
                : "500 10px -apple-system, BlinkMacSystemFont, sans-serif";
            const rawLbl = locTitle(s.node); const maxCh = isEn() ? 18 : 11; const labelTxt = rawLbl.length > maxCh ? rawLbl.slice(0, maxCh - 1) + "…" : rawLbl;
            const tw = ctx.measureText(labelTxt).width;
            const lx = s.sx + r + 6;
            const ly = s.sy - 6;
            const box = { x1: lx - 2, y1: ly - 2, x2: lx + tw + 4, y2: ly + 13 };
            const collides = !isFocus && drawnLabelBoxes.some((b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2));
            if (!collides) {
              drawnLabelBoxes.push(box);
              ctx.fillStyle = isFocus ? "#fef08a" : s.isSci ? "#ffffff" : "rgba(226, 232, 240, 0.88)";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText(labelTxt, lx, ly);
            }
            ctx.restore();
          });

          cosmosAnimId = requestAnimationFrame(drawFrame);
        }

        window._cosmosResizeHandler = resize;
        if (!window._cosmosResizeBound) {
          window._cosmosResizeBound = true;
          window.addEventListener("resize", () => {
            if (state.mainView === "cosmos" && typeof window._cosmosResizeHandler === "function") {
              window._cosmosResizeHandler();
            }
          });
        }

        cosmosAnimId = requestAnimationFrame(drawFrame);
      }

    return renderCosmos(nodes, edges);
  }

  window.SCIHIST_COSMOS = {
    init,
    renderCosmos: renderCosmosApi,
    stopCosmos,
  };
})();
