(function () {
  "use strict";

  let ctx = null;
  let expandedHeatCell = null; // "discId::eraId"
  let expandedBridgePair = null; // "discA::discB"

  function init(nextCtx) {
    ctx = nextCtx;
  }

  function ensureCtx() {
    if (!ctx) throw new Error("SCIHIST_ANALYTICS not initialized");
    return ctx;
  }

  function computeNiceAxis(maxVal, targetTicks = 4) {
    const safeMax = Math.max(1, Number(maxVal) || 1);
    const roughStep = safeMax / Math.max(1, targetTicks);
    const pow10 = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const norm = roughStep / pow10;
    let niceNorm = 1;
    if (norm <= 1) niceNorm = 1;
    else if (norm <= 2) niceNorm = 2;
    else if (norm <= 2.5) niceNorm = 2.5;
    else if (norm <= 5) niceNorm = 5;
    else niceNorm = 10;
    const step = niceNorm * pow10;
    const niceMax = Math.ceil(safeMax / step) * step;
    const ticks = [];
    for (let v = 0; v <= niceMax + step * 0.001; v += step) {
      ticks.push(Math.round(v));
    }
    return { niceMax, step, ticks };
  }

  function computeAnalyticsData(nodes, edges, activeDisciplines, eras, regions) {
    const discIds = activeDisciplines.map((d) => d.id);
    const eraIds = eras.map((e) => e.id);
    const regionIds = regions.map((r) => r.id);

    // 1. Primary Discipline x Era Matrix (partitioning nodes 1-to-1 so sum === nodes.length)
    const heatMatrix = {};
    const discTotals = {};
    const eraTotals = {};
    let maxHeatCell = 0;

    discIds.forEach((d) => {
      heatMatrix[d] = {};
      discTotals[d] = 0;
      eraIds.forEach((e) => {
        heatMatrix[d][e] = { total: 0, l1: 0, l2: 0, l3: 0, nodes: [] };
      });
    });
    eraIds.forEach((e) => {
      eraTotals[e] = 0;
    });

    // 2. Region x Era Matrix
    const regionTotals = {};
    const regionEra = {};
    regionIds.forEach((r) => {
      regionTotals[r] = 0;
      regionEra[r] = {};
      eraIds.forEach((e) => {
        regionEra[r][e] = 0;
      });
    });

    // 3. Polymaths & Confidence A count
    const polymaths = [];
    let confACount = 0;

    nodes.forEach((n) => {
      const pd = n.primary_discipline || "physics";
      const eid = n.era_id;
      if (heatMatrix[pd] && heatMatrix[pd][eid]) {
        const cell = heatMatrix[pd][eid];
        cell.total += 1;
        if (n.importance_tier === 1) cell.l1 += 1;
        else if (n.importance_tier === 2) cell.l2 += 1;
        else cell.l3 += 1;
        cell.nodes.push(n);
        if (cell.total > maxHeatCell) maxHeatCell = cell.total;
        discTotals[pd] += 1;
        eraTotals[eid] += 1;
      }
      const reg = n.region;
      if (regionEra[reg] && regionEra[reg][eid] !== undefined) {
        regionEra[reg][eid] += 1;
        regionTotals[reg] += 1;
      }
      if (n.confidence === "A") confACount += 1;
      if (Array.isArray(n.disciplines) && n.disciplines.length >= 2) {
        polymaths.push(n);
      }
    });

    polymaths.sort(
      (a, b) =>
        (b.disciplines?.length || 0) - (a.disciplines?.length || 0) ||
        b.degree - a.degree ||
        a.year - b.year
    );

    // 4. 6x6 Cross-Discipline Bridge Matrix
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const bridgeMatrix = {};
    let maxBridge = 0;
    discIds.forEach((a) => {
      bridgeMatrix[a] = {};
      discIds.forEach((b) => {
        bridgeMatrix[a][b] = { edges: [], polymaths: [] };
      });
    });

    edges.forEach((e) => {
      const s = nodeMap.get(e.source);
      const t = nodeMap.get(e.target);
      if (!s || !t) return;
      const sd = s.primary_discipline || "physics";
      const td = t.primary_discipline || "physics";
      if (sd !== td && bridgeMatrix[sd] && bridgeMatrix[sd][td]) {
        bridgeMatrix[sd][td].edges.push(e);
        bridgeMatrix[td][sd].edges.push(e);
      }
    });

    polymaths.forEach((n) => {
      const ds = n.disciplines || [];
      for (let i = 0; i < ds.length; i++) {
        for (let j = i + 1; j < ds.length; j++) {
          const a = ds[i];
          const b = ds[j];
          if (bridgeMatrix[a] && bridgeMatrix[a][b]) {
            bridgeMatrix[a][b].polymaths.push(n);
            bridgeMatrix[b][a].polymaths.push(n);
          }
        }
      }
    });

    discIds.forEach((a) => {
      discIds.forEach((b) => {
        if (a !== b) {
          const score = bridgeMatrix[a][b].edges.length + bridgeMatrix[a][b].polymaths.length;
          if (score > maxBridge) maxBridge = score;
        }
      });
    });

    return {
      heatMatrix,
      discTotals,
      eraTotals,
      maxHeatCell,
      regionTotals,
      regionEra,
      polymaths,
      confACount,
      bridgeMatrix,
      maxBridge,
    };
  }

  function renderRegionSvg(eras, regions, regionEra, eraTotals, isEnFn, shortEraLabel, locRegionLabel, escapeHtml) {
    const palette = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#e11d48", "#475569"];
    const w = 720;
    const h = 236;
    const padL = 40;
    const padR = 16;
    const padT = 18;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const maxEraVal = Math.max(1, ...eras.map((e) => eraTotals[e.id] || 0));
    const axis = computeNiceAxis(maxEraVal, 4);

    let svgParts = [];
    // Horizontal gridlines & Y ticks
    axis.ticks.forEach((tv) => {
      const y = padT + plotH - (tv / axis.niceMax) * plotH;
      svgParts.push(
        `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="3,3" stroke-width="1"/>`
      );
      svgParts.push(
        `<text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="var(--text-faint)">${tv}</text>`
      );
    });

    const colW = plotW / Math.max(1, eras.length);
    const barW = Math.min(44, colW * 0.56);

    eras.forEach((era, idx) => {
      const cx = padL + colW * idx + colW / 2;
      const x = cx - barW / 2;
      let acc = 0;
      regions.forEach((reg, rIdx) => {
        const val = (regionEra[reg.id] && regionEra[reg.id][era.id]) || 0;
        if (!val) return;
        const bh = (val / axis.niceMax) * plotH;
        const y = padT + plotH - ((acc + val) / axis.niceMax) * plotH;
        acc += val;
        const color = palette[rIdx % palette.length];
        const tip = `${shortEraLabel(era, "all")} · ${locRegionLabel(reg)}: ${val}`;
        svgParts.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(1, bh).toFixed(1)}" rx="2" fill="${color}" opacity="0.88"><title>${escapeHtml(tip)}</title></rect>`
        );
      });
      const total = eraTotals[era.id] || 0;
      const topY = padT + plotH - (total / axis.niceMax) * plotH - 5;
      svgParts.push(
        `<text x="${cx.toFixed(1)}" y="${Math.max(11, topY).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text-muted)">${total}</text>`
      );
      const lbl = shortEraLabel(era, "all");
      const shortLbl = lbl.length > 7 && !isEnFn() ? lbl.slice(0, 6) + "…" : lbl.length > 11 ? lbl.slice(0, 10) + "…" : lbl;
      svgParts.push(
        `<text x="${cx.toFixed(1)}" y="${h - 14}" text-anchor="middle" font-size="10.5" fill="var(--text-muted)"><title>${escapeHtml(lbl)}</title>${escapeHtml(shortLbl)}</text>`
      );
    });

    const legendHtml = regions
      .map((reg, rIdx) => {
        const color = palette[rIdx % palette.length];
        return `<span class="ana-legend-item"><span class="ana-legend-dot" style="background:${color}"></span>${escapeHtml(locRegionLabel(reg))}</span>`;
      })
      .join("");

    return `
      <div class="ana-svg-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="ana-svg" role="img" aria-label="${escapeHtml(isEnFn() ? "Regional traditions across 8 eras" : "五大地域传统跨八大时代分布图")}">
          ${svgParts.join("")}
        </svg>
        <div class="ana-legend">${legendHtml}</div>
      </div>
    `;
  }

  function renderAnalytics(filteredNodes, filteredEdges) {
    const c = ensureCtx();
    const {
      ACTIVE_DISCIPLINES,
      DISC_MAP,
      ERA_MAP,
      IDX,
      KIND_MAP,
      NODE_MAP,
      REL_MAP,
      TAX,
      escapeHtml,
      isEn,
      locDiscLabel,
      locEdge,
      locKindLabel,
      locRegionLabel,
      locShortYear,
      locSummary,
      locTitle,
      renderDisciplineRibbon,
      renderEraRibbon,
      renderFilters,
      renderHeaderStats,
      renderMain,
      renderTabs,
      selectNode,
      shortEraLabel,
      state,
      syncUrl,
    } = c;

    const host = document.getElementById("canvasHost");
    if (!host) return;

    const allNodes = IDX.nodes;
    const allEdges = IDX.edges;
    const activeDisciplines = ACTIVE_DISCIPLINES;
    const eras = TAX.eras;
    const regions = TAX.regions;

    const data = computeAnalyticsData(allNodes, allEdges, activeDisciplines, eras, regions);
    const en = isEn();
    const confAPct = allNodes.length ? ((data.confACount / allNodes.length) * 100).toFixed(1) : "0.0";
    const isSubset = filteredNodes.length !== allNodes.length;

    // Heatmap rows
    const heatHeaderCols = eras
      .map(
        (e) =>
          `<th title="${escapeHtml(shortEraLabel(e, "all"))} (${escapeHtml(e.range_label)})">${escapeHtml(
            en ? e.id.toUpperCase() : shortEraLabel(e, "all").slice(0, 5)
          )}</th>`
      )
      .join("");

    const heatRows = activeDisciplines
      .map((disc) => {
        const cells = eras
          .map((era) => {
            const cell = data.heatMatrix[disc.id][era.id];
            const ratio = data.maxHeatCell ? cell.total / data.maxHeatCell : 0;
            const alpha = cell.total === 0 ? 0.03 : 0.1 + ratio * 0.55;
            const key = `${disc.id}::${era.id}`;
            const activeCls = expandedHeatCell === key ? " is-selected" : "";
            const tip = `${locDiscLabel(disc)} · ${shortEraLabel(era, disc.id)}: ${cell.total} (L1:${cell.l1} / L2:${cell.l2} / L3:${cell.l3})`;
            return `<td class="ana-heat-cell${activeCls}" data-heat-cell="${escapeHtml(key)}" style="--heat-alpha:${alpha.toFixed(2)};--heat-color:${disc.color || "#2563eb"}" title="${escapeHtml(tip)}">
              <div class="ana-heat-num">${cell.total}</div>
              <div class="ana-heat-sub">${cell.l1}/${cell.l2}/${cell.l3}</div>
            </td>`;
          })
          .join("");
        return `<tr>
          <th class="ana-row-head"><span class="pill-dot" style="background:${disc.color}"></span>${escapeHtml(locDiscLabel(disc))}</th>
          ${cells}
          <td class="ana-total-col"><strong>${data.discTotals[disc.id]}</strong></td>
        </tr>`;
      })
      .join("");

    const eraTotalCols = eras.map((e) => `<td class="ana-total-col">${data.eraTotals[e.id]}</td>`).join("");

    // Expanded heatmap cell detail panel
    let heatDetailHtml = "";
    if (expandedHeatCell) {
      const [hd, he] = expandedHeatCell.split("::");
      const cell = data.heatMatrix[hd] && data.heatMatrix[hd][he];
      if (cell) {
        const dObj = DISC_MAP.get(hd);
        const eObj = ERA_MAP.get(he);
        const sortedNodes = [...cell.nodes].sort((a, b) => a.importance_tier - b.importance_tier || b.degree - a.degree || a.year - b.year);
        const listHtml = sortedNodes
          .map((n) => {
            const k = KIND_MAP.get(n.node_kind);
            return `<button type="button" class="ana-node-pill" data-ana-jump="${escapeHtml(n.id)}" title="${escapeHtml(locSummary(n))}">
              <span class="pill-dot" style="background:${k.color}"></span>
              <span class="ana-node-year">${escapeHtml(locShortYear(n))}</span>
              <strong>${escapeHtml(locTitle(n))}</strong>
              <span class="ana-tier-tag">L${n.importance_tier}</span>
            </button>`;
          })
          .join("");
        heatDetailHtml = `
          <div class="ana-expand-panel">
            <div class="ana-expand-head">
              <div>
                <strong>${escapeHtml(locDiscLabel(dObj))} × ${escapeHtml(shortEraLabel(eObj, hd))}</strong>
                <span class="ana-expand-meta">${cell.total} ${en ? "entities" : "个主节点"} · L1 ${cell.l1} / L2 ${cell.l2} / L3 ${cell.l3}</span>
              </div>
              <div class="ana-expand-actions">
                <button type="button" class="btn btn-xs primary" data-ana-filter-tl="${escapeHtml(hd)}::${escapeHtml(he)}">${en ? "Open in Timeline" : "在时间脉络查看"}</button>
                <button type="button" class="btn btn-xs" id="btnCloseHeatPanel">${en ? "Close" : "收起"}</button>
              </div>
            </div>
            <div class="ana-node-grid">${listHtml || `<span class="dock-empty">${en ? "No entities" : "暂无节点"}</span>`}</div>
          </div>
        `;
      }
    }

    // Regional summary strip
    const regionCardsHtml = regions
      .map((reg) => {
        const cnt = data.regionTotals[reg.id] || 0;
        const pct = allNodes.length ? ((cnt / allNodes.length) * 100).toFixed(1) : "0.0";
        return `<div class="ana-reg-card">
          <div class="ana-reg-name">${escapeHtml(locRegionLabel(reg))}</div>
          <div class="ana-reg-val"><strong>${cnt}</strong> <span>(${pct}%)</span></div>
        </div>`;
      })
      .join("");

    // 6x6 Cross-Discipline Bridge Matrix
    const bridgeHeader = activeDisciplines
      .map((d) => `<th>${escapeHtml(locDiscLabel(d).slice(0, en ? 6 : 4))}</th>`)
      .join("");
    const bridgeRows = activeDisciplines
      .map((da) => {
        const tds = activeDisciplines
          .map((db) => {
            if (da.id === db.id) {
              return `<td class="ana-bridge-diag">—</td>`;
            }
            const bCell = data.bridgeMatrix[da.id][db.id];
            const eCnt = bCell.edges.length;
            const pCnt = bCell.polymaths.length;
            const score = eCnt + pCnt;
            const alpha = score === 0 ? 0.03 : 0.1 + (score / Math.max(1, data.maxBridge)) * 0.5;
            const pairKey = [da.id, db.id].sort().join("::");
            const activeCls = expandedBridgePair === pairKey ? " is-selected" : "";
            const tip = `${locDiscLabel(da)} ↔ ${locDiscLabel(db)}: ${eCnt} ${en ? "bridge edges" : "条跨科边"}, ${pCnt} ${en ? "shared polymaths" : "位共享通才"}`;
            return `<td class="ana-bridge-cell${activeCls}" data-bridge-pair="${escapeHtml(pairKey)}" style="--heat-alpha:${alpha.toFixed(2)}" title="${escapeHtml(tip)}">
              <div class="ana-heat-num">${eCnt}</div>
              <div class="ana-heat-sub">${pCnt}${en ? "p" : "通"}</div>
            </td>`;
          })
          .join("");
        return `<tr><th class="ana-row-head"><span class="pill-dot" style="background:${da.color}"></span>${escapeHtml(locDiscLabel(da))}</th>${tds}</tr>`;
      })
      .join("");

    // Expanded bridge pair dual-column panel
    let bridgeDetailHtml = "";
    if (expandedBridgePair) {
      const [daId, dbId] = expandedBridgePair.split("::");
      const bCell = data.bridgeMatrix[daId] && data.bridgeMatrix[daId][dbId];
      if (bCell) {
        const da = DISC_MAP.get(daId);
        const db = DISC_MAP.get(dbId);
        const polyList = bCell.polymaths
          .map(
            (n) => `<button type="button" class="ana-node-pill" data-ana-jump="${escapeHtml(n.id)}">
              <span class="ana-node-year">${escapeHtml(locShortYear(n))}</span>
              <strong>${escapeHtml(locTitle(n))}</strong>
            </button>`
          )
          .join("");
        const edgeList = bCell.edges
          .slice(0, 18)
          .map((e) => {
            const s = NODE_MAP.get(e.source);
            const tNode = NODE_MAP.get(e.target);
            const eLoc = locEdge(e);
            const rel = REL_MAP.get(e.relation_type);
            return `<div class="ana-bridge-edge">
              <button type="button" class="link-btn" data-ana-jump="${escapeHtml(e.source)}">${escapeHtml(locTitle(s))}</button>
              <span class="ana-edge-arrow">→ ${escapeHtml(eLoc.label || (rel && rel.label) || "")} →</span>
              <button type="button" class="link-btn" data-ana-jump="${escapeHtml(e.target)}">${escapeHtml(locTitle(tNode))}</button>
              <div class="ana-edge-note">${escapeHtml(eLoc.note)}</div>
            </div>`;
          })
          .join("");
        bridgeDetailHtml = `
          <div class="ana-expand-panel">
            <div class="ana-expand-head">
              <div>
                <strong>${escapeHtml(locDiscLabel(da))} ↔ ${escapeHtml(locDiscLabel(db))}</strong>
                <span class="ana-expand-meta">${bCell.edges.length} ${en ? "cross-discipline edges" : "条跨科桥接边"} · ${bCell.polymaths.length} ${en ? "shared polymaths" : "位跨科通才"}</span>
              </div>
              <button type="button" class="btn btn-xs" id="btnCloseBridgePanel">${en ? "Close" : "收起"}</button>
            </div>
            <div class="ana-dual-cols">
              <div>
                <div class="ana-subhead">${en ? "Shared Polymaths" : "共享跨科通才"} (${bCell.polymaths.length})</div>
                <div class="ana-node-grid">${polyList || `<span class="dock-empty">${en ? "None" : "暂无"}</span>`}</div>
              </div>
              <div>
                <div class="ana-subhead">${en ? "Cross-Discipline Links" : "代表性跨学科桥接边"} (${bCell.edges.length})</div>
                <div class="ana-edge-list">${edgeList || `<span class="dock-empty">${en ? "None" : "暂无"}</span>`}</div>
              </div>
            </div>
          </div>
        `;
      }
    }

    // Top polymaths showcase
    const topPolyHtml = data.polymaths
      .slice(0, 12)
      .map((n) => {
        const dBadges = (n.disciplines || [])
          .map((did) => {
            const d = DISC_MAP.get(did);
            return `<span class="ana-disc-tag" style="border-color:${d?.color || "#94a3b8"};color:${d?.color || "var(--text)"}">${escapeHtml(locDiscLabel(d) || did)}</span>`;
          })
          .join("");
        return `<button type="button" class="ana-poly-card" data-ana-jump="${escapeHtml(n.id)}">
          <div class="ana-poly-head"><strong>${escapeHtml(locTitle(n))}</strong><span>${escapeHtml(locShortYear(n))}</span></div>
          <div class="ana-poly-tags">${dBadges}</div>
        </button>`;
      })
      .join("");

    host.innerHTML = `
      <div class="ana-page">
        <div class="ana-header-row">
          <div>
            <h2 class="ana-title">${en ? "Discipline × Era × Region Analytics" : "学科 × 时代 × 地域全景分析台"}</h2>
            <p class="ana-subtitle">${
              en
                ? `Full-corpus quantitative overview (${allNodes.length} entities, ${allEdges.length} links${isSubset ? `; current filter: ${filteredNodes.length} entities` : ""}). Click any matrix cell to inspect details.`
                : `全库宏观定量覆盖看板（共 ${allNodes.length} 实体、${allEdges.length} 关联边${isSubset ? `；当前筛选命中 ${filteredNodes.length} 项` : ""}）。点击矩阵任意单元格可展开明细并一键跳转。`
            }</p>
          </div>
          <div class="ana-export-bar">
            <button type="button" class="btn btn-xs" id="btnAnaExportMd">${en ? "Export Brief (MD)" : "导出专题讲义 (MD)"}</button>
            <button type="button" class="btn btn-xs" id="btnAnaExportCsv">${en ? "Export CSV" : "导出数据表 (CSV)"}</button>
          </div>
        </div>

        <div class="ana-kpi-row">
          <div class="ana-kpi"><div class="ana-kpi-label">${en ? "Total Entities" : "全库实体"}</div><div class="ana-kpi-val">${allNodes.length}</div></div>
          <div class="ana-kpi"><div class="ana-kpi-label">${en ? "Knowledge Links" : "关联边总数"}</div><div class="ana-kpi-val">${allEdges.length}</div></div>
          <div class="ana-kpi"><div class="ana-kpi-label">${en ? "Active Disciplines" : "激活学科"}</div><div class="ana-kpi-val">${activeDisciplines.length} × ${eras.length}</div></div>
          <div class="ana-kpi"><div class="ana-kpi-label">${en ? "Cross-Disc Polymaths" : "跨科通才节点"}</div><div class="ana-kpi-val">${data.polymaths.length}</div></div>
          <div class="ana-kpi"><div class="ana-kpi-label">${en ? "Grade-A Primary Sources" : "A 级一手文献占比"}</div><div class="ana-kpi-val">${confAPct}%</div></div>
        </div>

        <section class="ana-card">
          <div class="ana-card-head">
            <h3>${en ? "1. Discipline × Era Density Matrix (Total & L1/L2/L3)" : "一、6 学科 × 8 时代密度与重要度（L1/L2/L3）热力矩阵"}</h3>
            <span class="ana-hint">${en ? "Click any cell to expand entity list" : "点击任意单元格展开该分册实体清单"}</span>
          </div>
          <div class="table-scroll">
            <table class="ana-matrix-table">
              <thead><tr><th>${en ? "Discipline" : "主学科"}</th>${heatHeaderCols}<th>${en ? "Total" : "合计"}</th></tr></thead>
              <tbody>
                ${heatRows}
                <tr class="ana-total-row"><th>${en ? "Era Total" : "时代小计"}</th>${eraTotalCols}<td class="ana-total-col"><strong>${allNodes.length}</strong></td></tr>
              </tbody>
            </table>
          </div>
          ${heatDetailHtml}
        </section>

        <section class="ana-card">
          <div class="ana-card-head">
            <h3>${en ? "2. Five Regional Traditions Across 8 Eras" : "二、五大地域传统占比与跨时代演进分布"}</h3>
            <span class="ana-hint">${en ? "Reveals non-Western coverage density across eras" : "直观诊断欧洲中心外东亚、伊斯兰与印度等地域覆盖厚薄"}</span>
          </div>
          ${renderRegionSvg(eras, regions, data.regionEra, data.eraTotals, isEn, shortEraLabel, locRegionLabel, escapeHtml)}
          <div class="ana-reg-grid">${regionCardsHtml}</div>
        </section>

        <section class="ana-card">
          <div class="ana-card-head">
            <h3>${en ? "3. Cross-Discipline Bridge Matrix & Polymaths" : "三、跨学科桥接矩阵（连边 / 共享通才）与核心通才榜"}</h3>
            <span class="ana-hint">${en ? "Click any off-diagonal cell for bridge links & polymaths" : "点击非对角单元格展开双栏桥接通才与跨科连边"}</span>
          </div>
          <div class="table-scroll">
            <table class="ana-matrix-table">
              <thead><tr><th>${en ? "Discipline" : "学科"}</th>${bridgeHeader}</tr></thead>
              <tbody>${bridgeRows}</tbody>
            </table>
          </div>
          ${bridgeDetailHtml}
          <div class="ana-subhead" style="margin-top:14px;">${en ? "Top Multi-Disciplinary Polymaths" : "高连接度跨学科通才（横跨 2–4 学科）"}</div>
          <div class="ana-poly-grid">${topPolyHtml}</div>
        </section>
      </div>
    `;

    // Wire interactions
    host.querySelectorAll("[data-heat-cell]").forEach((td) => {
      td.addEventListener("click", () => {
        const key = td.dataset.heatCell;
        expandedHeatCell = expandedHeatCell === key ? null : key;
        renderAnalytics(filteredNodes, filteredEdges);
      });
    });

    host.querySelectorAll("[data-bridge-pair]").forEach((td) => {
      td.addEventListener("click", () => {
        const pair = td.dataset.bridgePair;
        expandedBridgePair = expandedBridgePair === pair ? null : pair;
        renderAnalytics(filteredNodes, filteredEdges);
      });
    });

    host.querySelector("#btnCloseHeatPanel")?.addEventListener("click", () => {
      expandedHeatCell = null;
      renderAnalytics(filteredNodes, filteredEdges);
    });

    host.querySelector("#btnCloseBridgePanel")?.addEventListener("click", () => {
      expandedBridgePair = null;
      renderAnalytics(filteredNodes, filteredEdges);
    });

    host.querySelectorAll("[data-ana-jump]").forEach((btn) => {
      btn.addEventListener("click", () => selectNode(btn.dataset.anaJump));
    });

    host.querySelectorAll("[data-ana-filter-tl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [dId, eId] = btn.dataset.anaFilterTl.split("::");
        state.disciplineId = dId;
        state.eraId = eId;
        state.mainView = "timeline";
        renderHeaderStats();
        renderDisciplineRibbon();
        renderEraRibbon();
        renderFilters();
        renderTabs();
        renderMain();
        syncUrl();
      });
    });

    host.querySelector("#btnAnaExportCsv")?.addEventListener("click", () => {
      if (window.SCIHIST_WORKBENCH) window.SCIHIST_WORKBENCH.exportFilteredCsv(filteredNodes);
    });
    host.querySelector("#btnAnaExportMd")?.addEventListener("click", () => {
      if (window.SCIHIST_WORKBENCH) window.SCIHIST_WORKBENCH.exportTopicMarkdown(filteredNodes);
    });
  }

  window.SCIHIST_ANALYTICS = {
    init,
    computeNiceAxis,
    computeAnalyticsData,
    renderAnalytics,
  };
})();
