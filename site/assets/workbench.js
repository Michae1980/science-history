(function () {
  "use strict";

  const DB_NAME = "scihist_workbench_v1";
  const STORE_NAME = "kv";
  const DATA_KEY = "workspace_data";
  const LS_FALLBACK_KEY = "scihist_workbench_fallback_v1";

  let ctx = null;
  let storeData = { version: 1, notes: {} };
  let wbFilter = "all"; // all | read | reading | noted

  function init(nextCtx) {
    ctx = nextCtx;
  }

  function ensureCtx() {
    if (!ctx) throw new Error("SCIHIST_WORKBENCH not initialized");
    return ctx;
  }

  function todayStamp() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}${m}${day}`;
  }

  // ------------------- IndexedDB + localStorage Fallback -------------------
  function openIdb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("no-idb"));
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error("idb-open-failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function loadFallbackLocal() {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(LS_FALLBACK_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.notes === "object") {
          storeData = { version: 1, notes: parsed.notes };
        }
      }
    } catch (_) {}
  }

  function saveFallbackLocal() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(storeData));
      }
    } catch (_) {}
  }

  function loadStore(onLoaded) {
    loadFallbackLocal();
    updateBadge();
    openIdb()
      .then((db) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(DATA_KEY);
        req.onsuccess = () => {
          if (req.result && typeof req.result.notes === "object") {
            storeData = { version: 1, notes: req.result.notes };
            saveFallbackLocal();
          }
          updateBadge();
          if (typeof onLoaded === "function") onLoaded();
        };
        req.onerror = () => {
          if (typeof onLoaded === "function") onLoaded();
        };
      })
      .catch(() => {
        if (typeof onLoaded === "function") onLoaded();
      });
  }

  function persistStore() {
    saveFallbackLocal();
    updateBadge();
    openIdb()
      .then((db) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(storeData, DATA_KEY);
      })
      .catch(() => {});
  }

  function getEntry(nodeId) {
    return storeData.notes[nodeId] || { status: "unread", note: "", updatedAt: "" };
  }

  function setEntry(nodeId, patch) {
    const cur = getEntry(nodeId);
    const next = {
      status: patch.status !== undefined ? patch.status : cur.status,
      note: patch.note !== undefined ? String(patch.note) : cur.note,
      updatedAt: new Date().toISOString(),
    };
    if (next.status === "unread" && !next.note.trim()) {
      delete storeData.notes[nodeId];
    } else {
      storeData.notes[nodeId] = next;
    }
    persistStore();
    return next;
  }

  function countActiveEntries() {
    return Object.keys(storeData.notes).length;
  }

  function updateBadge() {
    const badge = document.getElementById("wbBadge");
    if (!badge) return;
    const cnt = countActiveEntries();
    badge.textContent = String(cnt);
    badge.style.display = cnt > 0 ? "inline-block" : "none";
  }

  // ------------------- Exporters (MD with BIB / UTF-8 BOM CSV / JSON Patch) -------------------
  function downloadTextFile(filename, content, mime = "text/plain;charset=utf-8") {
    if (typeof Blob === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return false;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  function csvCell(val) {
    const s = String(val ?? "");
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildCsv(nodes) {
    const { DISC_MAP, locDiscLabel, locSummary, locTitle, locYear } = ensureCtx();
    const header = [
      "id",
      "title",
      "english_title",
      "node_kind",
      "primary_discipline",
      "disciplines",
      "era_id",
      "year",
      "year_display",
      "region",
      "importance_tier",
      "confidence",
      "degree",
      "summary",
      "read_status",
      "personal_note",
    ];
    const rows = [header.map(csvCell).join(",")];
    nodes.forEach((n) => {
      const entry = getEntry(n.id);
      const discs = (n.disciplines || [n.primary_discipline || "physics"])
        .map((did) => locDiscLabel(DISC_MAP.get(did)) || did)
        .join("; ");
      rows.push(
        [
          n.id,
          locTitle(n),
          n.english_title || "",
          n.node_kind,
          n.primary_discipline || "physics",
          discs,
          n.era_id,
          n.year,
          locYear(n),
          n.region,
          n.importance_tier,
          n.confidence,
          n.degree,
          locSummary(n),
          entry.status,
          entry.note,
        ]
          .map(csvCell)
          .join(",")
      );
    });
    return "\uFEFF" + rows.join("\r\n") + "\r\n";
  }

  function collectBibSources(nodeIds) {
    const { DOCS } = ensureCtx();
    const bibMap = new Map();
    nodeIds.forEach((nid) => {
      const doc = DOCS[nid];
      const sources = doc?.scholarly_layer?.sources || [];
      sources.forEach((s) => {
        const key = s.id || s.citation;
        if (key && !bibMap.has(key)) {
          bibMap.set(key, s);
        }
      });
    });
    return Array.from(bibMap.values());
  }

  function formatBibSection(sources, en) {
    if (!sources.length) return "";
    const lines = [en ? "## References (BIB Index)" : "## 参考文献索引（BIB）", ""];
    sources.forEach((s) => {
      const tag = s.id ? `[${s.id}] ` : "";
      const lvl = s.level ? `(${en ? "Grade" : "置信度"} ${s.level}) ` : "";
      lines.push(`- ${tag}${lvl}${s.citation}`);
    });
    return lines.join("\n");
  }

  function buildTopicMarkdown(nodes) {
    const { DISC_MAP, ERA_MAP, isEn, locDiscLabel, locDoc, locSummary, locTitle, locYear, state } = ensureCtx();
    const en = isEn();
    const sorted = [...nodes].sort((a, b) => a.year - b.year || a.importance_tier - b.importance_tier);
    const discName =
      state.disciplineId === "all"
        ? en
          ? "All Disciplines"
          : "全科学史"
        : locDiscLabel(DISC_MAP.get(state.disciplineId)) || state.disciplineId;
    const eraName =
      state.eraId === "all"
        ? en
          ? "All 8 Eras"
          : "全八大时代"
        : ERA_MAP.get(state.eraId)?.title || state.eraId;

    const lines = [
      `# ${en ? "History of Science Topic Brief" : "科学发展史专题演进讲义"}: ${discName} · ${eraName}`,
      "",
      `> ${en ? "Generated" : "导出日期"}: ${new Date().toISOString().slice(0, 10)} | ${en ? "Entities" : "涵盖实体"}: ${sorted.length}`,
      "",
    ];

    sorted.slice(0, 120).forEach((n, idx) => {
      const doc = locDoc(n);
      const entry = getEntry(n.id);
      lines.push(`## ${idx + 1}. ${locTitle(n)} (${locYear(n)})`);
      lines.push(`- **${en ? "Summary" : "核心提要"}**: ${locSummary(n)}`);
      if (doc?.popular_layer?.core_insight) {
        lines.push(`- **${en ? "Core Insight" : "核心思想"}**: ${doc.popular_layer.core_insight}`);
      }
      if (doc?.popular_layer?.external_impact) {
        lines.push(`- **${en ? "Cross-Domain Impact" : "跨领域影响"}**: ${doc.popular_layer.external_impact}`);
      }
      if (entry.note.trim()) {
        lines.push(`- **${en ? "Personal Note" : "个人批注"}**: ${entry.note.trim()}`);
      }
      lines.push("");
    });

    const bibs = collectBibSources(sorted.slice(0, 120).map((n) => n.id));
    if (bibs.length) {
      lines.push(formatBibSection(bibs, en));
      lines.push("");
    }
    return lines.join("\n");
  }

  function buildPathMarkdown(pathRes) {
    const { NODE_MAP, REL_MAP, isEn, locDoc, locEdge, locRelLabel, locSummary, locTitle, locYear } = ensureCtx();
    if (!Array.isArray(pathRes) || pathRes.length === 0) return "";
    const en = isEn();
    const startNode = NODE_MAP.get(pathRes[0]);
    const endNode = NODE_MAP.get(pathRes[pathRes.length - 1].nodeId || pathRes[0]);
    const nodeIds = [pathRes[0]];

    const lines = [
      `# ${en ? "Scientific Lineage Path Brief" : "科学演进脉络讲义"}: ${locTitle(startNode)} → ${locTitle(endNode)}`,
      "",
      `> ${en ? "Hops" : "演进跳数"}: ${pathRes.length - 1} | ${en ? "Generated" : "导出日期"}: ${new Date().toISOString().slice(0, 10)}`,
      "",
      `## 1. ${locTitle(startNode)} (${locYear(startNode)})`,
      locSummary(startNode),
      "",
    ];

    const startDoc = locDoc(startNode);
    if (startDoc?.popular_layer?.core_insight) {
      lines.push(`- **${en ? "Core Insight" : "核心思想"}**: ${startDoc.popular_layer.core_insight}`);
      lines.push("");
    }

    for (let i = 1; i < pathRes.length; i++) {
      const hop = pathRes[i];
      const tgt = NODE_MAP.get(hop.nodeId);
      nodeIds.push(hop.nodeId);
      const rel = REL_MAP.get(hop.edge.relation_type);
      const eLoc = locEdge(hop.edge);
      const dirArrow = hop.reverse ? (en ? "← (reverse)" : "⬅（逆向溯源）") : "→";
      lines.push(`> ${dirArrow} **[${locRelLabel(rel)} · ${eLoc.label}]** ${eLoc.note}`);
      lines.push("");
      lines.push(`## ${i + 1}. ${locTitle(tgt)} (${locYear(tgt)})`);
      lines.push(locSummary(tgt));
      const tDoc = locDoc(tgt);
      if (tDoc?.popular_layer?.core_insight) {
        lines.push(`- **${en ? "Core Insight" : "核心思想"}**: ${tDoc.popular_layer.core_insight}`);
      }
      lines.push("");
    }

    const bibs = collectBibSources(nodeIds);
    if (bibs.length) {
      lines.push(formatBibSection(bibs, en));
      lines.push("");
    }
    return lines.join("\n");
  }

  function exportFilteredCsv(nodes) {
    const { isEn, showToast } = ensureCtx();
    const csv = buildCsv(nodes);
    downloadTextFile(`science-history-entities-${todayStamp()}.csv`, csv, "text/csv;charset=utf-8");
    showToast(isEn() ? `Exported ${nodes.length} entities (CSV)` : `已导出 ${nodes.length} 条实体数据表 (CSV)`);
  }

  function exportTopicMarkdown(nodes) {
    const { isEn, showToast } = ensureCtx();
    const md = buildTopicMarkdown(nodes);
    downloadTextFile(`science-history-brief-${todayStamp()}.md`, md, "text/markdown;charset=utf-8");
    showToast(isEn() ? "Exported Markdown topic brief with BIB index" : "已导出专题演进讲义（含 BIB 文献表）");
  }

  function exportPathMarkdown(pathRes) {
    const { isEn, showToast } = ensureCtx();
    const md = buildPathMarkdown(pathRes);
    if (!md) return;
    downloadTextFile(`science-history-path-${todayStamp()}.md`, md, "text/markdown;charset=utf-8");
    showToast(isEn() ? "Exported path brief with BIB references" : "已导出路径演进讲义（含 BIB 文献表）");
  }

  function exportPatchJson() {
    return JSON.stringify(
      {
        schema: "science-history-workspace-patch.v1",
        exported_at: new Date().toISOString(),
        notes: storeData.notes,
      },
      null,
      2
    );
  }

  function importPatchJson(rawText) {
    const { NODE_MAP } = ensureCtx();
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed.notes !== "object") {
      throw new Error("Invalid workspace patch format");
    }
    let merged = 0;
    Object.entries(parsed.notes).forEach(([nid, item]) => {
      if (!NODE_MAP.has(nid) || !item || typeof item !== "object") return;
      const status = ["unread", "reading", "read"].includes(item.status) ? item.status : "unread";
      const note = typeof item.note === "string" ? item.note : "";
      if (status !== "unread" || note.trim()) {
        storeData.notes[nid] = { status, note, updatedAt: item.updatedAt || new Date().toISOString() };
        merged += 1;
      }
    });
    persistStore();
    return merged;
  }

  // ------------------- Drawer Inline Personal Notes Widget -------------------
  function mountDrawerWorkbench(nodeId, container) {
    const { escapeHtml, isEn, showToast } = ensureCtx();
    if (!container || !nodeId) return;
    const en = isEn();
    const entry = getEntry(nodeId);

    const statusBtns = [
      { id: "unread", label: en ? "Unread" : "未读" },
      { id: "reading", label: en ? "Reading" : "在读" },
      { id: "read", label: en ? "Read" : "已精读" },
    ]
      .map(
        (s) =>
          `<button type="button" class="wb-status-btn${entry.status === s.id ? " active" : ""}" data-wb-status="${s.id}">${s.label}</button>`
      )
      .join("");

    container.innerHTML = `
      <div class="wb-drawer-card">
        <div class="wb-drawer-head">
          <strong>${en ? "Personal Study Notes (Local)" : "个人读书笔记（离线本地存储）"}</strong>
          <div class="wb-status-group">${statusBtns}</div>
        </div>
        <textarea id="wbDrawerNote" class="wb-textarea" rows="3" placeholder="${escapeHtml(
          en ? "Write personal notes, questions, or cross-references..." : "记录读书批注、延伸问题或跨学科联想（自动存于本地 IndexedDB）…"
        )}">${escapeHtml(entry.note)}</textarea>
        <div class="wb-drawer-foot">
          <span class="wb-saved-hint" id="wbSavedHint">${
            entry.updatedAt ? (en ? "Saved locally" : "已本地保存") : en ? "Stored offline in browser" : "仅保存在本机浏览器"
          }</span>
          <button type="button" class="btn btn-xs primary" id="btnWbSaveNote">${en ? "Save Note" : "保存批注"}</button>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-wb-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextStatus = btn.dataset.wbStatus;
        setEntry(nodeId, { status: nextStatus });
        container.querySelectorAll("[data-wb-status]").forEach((b) => b.classList.toggle("active", b === btn));
        const hint = container.querySelector("#wbSavedHint");
        if (hint) hint.textContent = en ? "Status updated" : "阅读状态已更新";
      });
    });

    const saveNote = () => {
      const ta = container.querySelector("#wbDrawerNote");
      if (!ta) return;
      setEntry(nodeId, { note: ta.value });
      const hint = container.querySelector("#wbSavedHint");
      if (hint) hint.textContent = en ? "Saved locally" : "已保存至本地";
      showToast(en ? "Personal note saved" : "个人批注已保存");
    };

    container.querySelector("#btnWbSaveNote")?.addEventListener("click", saveNote);
  }

  // ------------------- Personal Workbench Modal -------------------
  function renderWorkbenchModal() {
    const { NODE_MAP, escapeHtml, getFilteredNodes, isEn, locShortYear, locTitle, selectNode, showToast } = ensureCtx();
    const body = document.getElementById("workbenchModalBody");
    const titleEl = document.getElementById("workbenchModalTitle");
    if (!body) return;
    const en = isEn();
    if (titleEl) {
      titleEl.textContent = en ? "Personal Study Workbench & Exports" : "离线个人学习工作台与研报导出";
    }

    const entries = Object.entries(storeData.notes)
      .filter(([nid]) => NODE_MAP.has(nid))
      .map(([nid, rec]) => ({ node: NODE_MAP.get(nid), ...rec }))
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    const filtered = entries.filter((it) => {
      if (wbFilter === "read") return it.status === "read";
      if (wbFilter === "reading") return it.status === "reading";
      if (wbFilter === "noted") return Boolean(it.note && it.note.trim());
      return true;
    });

    const filterBtns = [
      { id: "all", label: `${en ? "All" : "全部"} (${entries.length})` },
      { id: "read", label: `${en ? "Read" : "已精读"} (${entries.filter((x) => x.status === "read").length})` },
      { id: "reading", label: `${en ? "Reading" : "在读"} (${entries.filter((x) => x.status === "reading").length})` },
      { id: "noted", label: `${en ? "With Notes" : "含批注"} (${entries.filter((x) => x.note && x.note.trim()).length})` },
    ]
      .map(
        (f) => `<button type="button" class="btn btn-xs${wbFilter === f.id ? " primary" : ""}" data-wb-filter="${f.id}">${f.label}</button>`
      )
      .join("");

    const listHtml = filtered.length
      ? filtered
          .map((it) => {
            const stLabel =
              it.status === "read" ? (en ? "Read" : "已精读") : it.status === "reading" ? (en ? "Reading" : "在读") : en ? "Noted" : "批注";
            return `<div class="wb-item">
              <div class="wb-item-head">
                <button type="button" class="link-btn" data-wb-jump="${escapeHtml(it.node.id)}"><strong>${escapeHtml(locTitle(it.node))}</strong> (${escapeHtml(locShortYear(it.node))})</button>
                <span class="conf-badge conf-${it.status === "read" ? "A" : "B"}">${stLabel}</span>
              </div>
              ${it.note ? `<div class="wb-item-note">${escapeHtml(it.note)}</div>` : ""}
            </div>`;
          })
          .join("")
      : `<div class="empty-state" style="padding:20px;">${
          en
            ? "No personal study marks yet. Open any entity drawer to mark reading progress or add notes."
            : "暂无本地读书记录。点击任意实体并在右侧详情抽屉中标记阅读状态或撰写批注即可自动同步至此。"
        }</div>`;

    const curFiltered = getFilteredNodes();

    body.innerHTML = `
      <div class="wb-toolbar">
        <div class="wb-toolbar-group">
          <button type="button" class="btn btn-xs primary" id="btnWbExportMd">${en ? `Export Topic MD (${curFiltered.length})` : `导出当前专题讲义 MD (${curFiltered.length})`}</button>
          <button type="button" class="btn btn-xs" id="btnWbExportCsv">${en ? `Export CSV (${curFiltered.length})` : `导出实体 CSV (${curFiltered.length})`}</button>
        </div>
        <div class="wb-toolbar-group">
          <button type="button" class="btn btn-xs" id="btnWbExportPatch">${en ? "Backup JSON Patch" : "导出补丁包 JSON"}</button>
          <label class="btn btn-xs" style="cursor:pointer;">
            ${en ? "Import JSON Patch" : "导入补丁包 JSON"}
            <input type="file" id="wbImportFile" accept=".json,application/json" style="display:none;" />
          </label>
        </div>
      </div>
      <div class="wb-filter-row">${filterBtns}</div>
      <div class="wb-list">${listHtml}</div>
    `;

    body.querySelectorAll("[data-wb-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        wbFilter = btn.dataset.wbFilter;
        renderWorkbenchModal();
      });
    });

    body.querySelectorAll("[data-wb-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("workbenchModal")?.classList.remove("open");
        selectNode(btn.dataset.wbJump);
      });
    });

    body.querySelector("#btnWbExportMd")?.addEventListener("click", () => exportTopicMarkdown(curFiltered));
    body.querySelector("#btnWbExportCsv")?.addEventListener("click", () => exportFilteredCsv(curFiltered));
    body.querySelector("#btnWbExportPatch")?.addEventListener("click", () => {
      downloadTextFile(`science-history-workspace-patch-${todayStamp()}.json`, exportPatchJson(), "application/json;charset=utf-8");
      showToast(en ? "Workspace patch exported" : "已导出个人工作台补丁包");
    });

    body.querySelector("#wbImportFile")?.addEventListener("change", (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const cnt = importPatchJson(String(reader.result || ""));
          renderWorkbenchModal();
          showToast(en ? `Imported ${cnt} records` : `已合并导入 ${cnt} 条读书记录`);
        } catch (_) {
          showToast(en ? "Invalid JSON patch file" : "补丁包 JSON 格式无效");
        }
      };
      reader.readAsText(file, "utf-8");
    });
  }

  function openWorkbenchModal() {
    renderWorkbenchModal();
    document.getElementById("workbenchModal")?.classList.add("open");
  }

  window.SCIHIST_WORKBENCH = {
    init,
    loadStore,
    getEntry,
    setEntry,
    countActiveEntries,
    mountDrawerWorkbench,
    openWorkbenchModal,
    buildCsv,
    buildTopicMarkdown,
    buildPathMarkdown,
    exportFilteredCsv,
    exportTopicMarkdown,
    exportPathMarkdown,
    exportPatchJson,
    importPatchJson,
  };
})();
