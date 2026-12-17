#!/usr/bin/env node
/**
 * Zero-dependency Node VM smoke test for Science History Workbench (P0 + P1).
 * Verifies:
 *  1. Built site artifacts & size budgets (index.html <= 120 KB, app.css <= 80 KB)
 *  2. SVG Sprite, #siteNavDock, #methodQuickBar, lazy cosmos/analytics loaders, and zero fetch() calls
 *  3. Data index + EN i18n overlay + real era doc shard loading in VM
 *  4. Modular view engines (SCIHIST_TIMELINE, SCIHIST_GRAPH, SCIHIST_COSMOS, SCIHIST_ANALYTICS, SCIHIST_WORKBENCH)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE = path.join(ROOT, "site");

function readUtf8(relPath) {
  const full = path.join(SITE, relPath);
  assert.ok(fs.existsSync(full), `Missing built file: site/${relPath}`);
  return fs.readFileSync(full, "utf8");
}

function fileSize(relPath) {
  return fs.statSync(path.join(SITE, relPath)).size;
}

// 1. Artifact existence & budget checks
const html = readUtf8("index.html");
const css = readUtf8("assets/app.css");
const i18nUiSrc = readUtf8("assets/i18n-ui.js");
const timelineSrc = readUtf8("assets/timeline.js");
const graphSrc = readUtf8("assets/graph.js");
const cosmosSrc = readUtf8("assets/cosmos.js");
const analyticsSrc = readUtf8("assets/analytics.js");
const workbenchSrc = readUtf8("assets/workbench.js");
const searchIdxSrc = readUtf8("assets/search-idx.js");
const supplementsUiSrc = readUtf8("assets/supplements.js");
const indexSrc = readUtf8("data/index.js");
const supplementsDataSrc = readUtf8("data/supplements.js");
const enIndexSrc = readUtf8("data/i18n/en_index.js");
const physEra02DocsSrc = readUtf8("data/docs/docs_physics_era_02.js");
const swSrc = readUtf8("sw.js");
const idxBucketsSrc = [];
for (let h = 0; h < 16; h++) {
  const hex = h.toString(16);
  idxBucketsSrc.push({ hex, src: readUtf8(`data/idx/idx_${hex}.js`) });
}

const htmlBytes = fileSize("index.html");
const cssBytes = fileSize("assets/app.css");
assert.ok(htmlBytes <= 120 * 1024, `site/index.html exceeds 120 KB budget: ${htmlBytes}`);
assert.ok(cssBytes <= 80 * 1024, `site/assets/app.css exceeds 80 KB budget: ${cssBytes}`);

// 2. Structural & offline guarantees
assert.ok(html.includes('href="assets/app.css"'), "index.html must link assets/app.css");
assert.ok(html.includes('id="uiSprite"'), "index.html must include monochrome SVG sprite #uiSprite");
assert.ok(html.includes('id="siteNavDock"'), "index.html must include #siteNavDock");
assert.ok(html.includes('id="methodQuickBar"'), "index.html must include #methodQuickBar");
assert.ok(html.includes('id="workbenchModal"'), "index.html must include #workbenchModal");
assert.ok(html.includes('src="assets/timeline.js"'), "index.html must load assets/timeline.js");
assert.ok(html.includes('src="assets/graph.js"'), "index.html must load assets/graph.js");
assert.ok(html.includes('src="assets/workbench.js"'), "index.html must load assets/workbench.js");
assert.ok(html.includes('src="assets/search-idx.js"'), "index.html must load assets/search-idx.js");
assert.ok(html.includes('src="assets/supplements.js"'), "index.html must load assets/supplements.js");
assert.ok(html.includes('sc.src = "assets/cosmos.js"'), "index.html must lazy-load assets/cosmos.js");
assert.ok(html.includes('sc.src = "assets/analytics.js"'), "index.html must lazy-load assets/analytics.js");
assert.ok(!html.includes('<script src="assets/cosmos.js"'), "cosmos.js should be lazy-loaded");
assert.ok(!html.includes('<script src="assets/analytics.js"'), "analytics.js should be lazy-loaded");
assert.ok(!html.includes('src="data/ft/'), "legacy data/ft/ scripts should be replaced by 16-bucket idx/");
assert.ok(html.includes("scihist_nav_dock_v1"), "Nav dock localStorage key missing");
assert.ok(css.includes(".site-nav-dock"), "app.css missing .site-nav-dock styles");
assert.ok(css.includes(".ana-page"), "app.css missing .ana-page styles");
assert.ok(css.includes(".wb-drawer-card"), "app.css missing .wb-drawer-card styles");
assert.ok(css.includes(".supp-card"), "app.css missing .supp-card styles");
for (const asset of [
  "./assets/app.css",
  "./assets/i18n-ui.js",
  "./assets/timeline.js",
  "./assets/graph.js",
  "./assets/cosmos.js",
  "./assets/analytics.js",
  "./assets/workbench.js",
  "./assets/search-idx.js",
  "./assets/supplements.js",
  "./data/supplements.js",
  "./data/idx/idx_0.js",
  "./data/idx/idx_f.js",
]) {
  assert.ok(swSrc.includes(asset), `sw.js missing ${asset}`);
}

for (const [label, src] of [
  ["index.html", html],
  ["assets/timeline.js", timelineSrc],
  ["assets/graph.js", graphSrc],
  ["assets/cosmos.js", cosmosSrc],
  ["assets/analytics.js", analyticsSrc],
  ["assets/workbench.js", workbenchSrc],
  ["assets/search-idx.js", searchIdxSrc],
  ["assets/supplements.js", supplementsUiSrc],
]) {
  const hasFetch = src
    .split("\n")
    .some((line) => line.includes("fetch(") && !line.trim().startsWith("//"));
  assert.ok(!hasFetch, `${label} must not call fetch() (breaks file:// offline mode)`);
}

// 3. Lightweight DOM mock + VM execution
function makeEl(id = "") {
  const cls = new Set();
  return {
    id,
    innerHTML: "",
    textContent: "",
    style: {},
    dataset: {},
    clientWidth: 1200,
    clientHeight: 720,
    scrollWidth: 2400,
    scrollLeft: 0,
    scrollTop: 0,
    classList: {
      add: (...a) => a.forEach((x) => cls.add(x)),
      remove: (...a) => a.forEach((x) => cls.delete(x)),
      toggle: (x, force) =>
        force === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : force ? cls.add(x) : cls.delete(x),
      contains: (x) => cls.has(x),
    },
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 720, right: 1200, bottom: 720 }),
    appendChild: () => {},
  };
}

const elRegistry = new Map([
  ["canvasHost", makeEl("canvasHost")],
  ["timelineMinimap", makeEl("timelineMinimap")],
  ["tlHoverCard", makeEl("tlHoverCard")],
  ["detailDrawer", makeEl("detailDrawer")],
  ["wbBadge", makeEl("wbBadge")],
]);

const lsStore = new Map();
const i18nStore = {};
const docsStore = {};
const sandbox = {
  console,
  Math,
  Date,
  Map,
  Set,
  Array,
  Object,
  Number,
  String,
  Boolean,
  JSON,
  URLSearchParams,
  localStorage: {
    getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
    setItem: (k, v) => lsStore.set(k, String(v)),
    removeItem: (k) => lsStore.delete(k),
  },
  setTimeout: () => 1,
  clearTimeout: () => {},
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  document: {
    getElementById: (id) => elRegistry.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(tag),
    documentElement: { getAttribute: () => null, lang: "zh-CN" },
    head: { appendChild: () => {} },
    body: { appendChild: () => {} },
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.SCIHIST_REGISTER_I18N_INDEX = (lang, payload) => {
  i18nStore[lang] = payload;
};
sandbox.PHYHIST_REGISTER_DOCS = (_eraId, map) => {
  Object.assign(docsStore, map);
};
sandbox.innerWidth = 1440;
sandbox.innerHeight = 900;
sandbox.addEventListener = () => {};

const vmCtx = vm.createContext(sandbox);
vm.runInContext(indexSrc, vmCtx, { filename: "site/data/index.js" });
vm.runInContext(enIndexSrc, vmCtx, { filename: "site/data/i18n/en_index.js" });
vm.runInContext(physEra02DocsSrc, vmCtx, { filename: "site/data/docs/docs_physics_era_02.js" });
vm.runInContext(i18nUiSrc, vmCtx, { filename: "site/assets/i18n-ui.js" });
vm.runInContext(timelineSrc, vmCtx, { filename: "site/assets/timeline.js" });
vm.runInContext(graphSrc, vmCtx, { filename: "site/assets/graph.js" });
vm.runInContext(cosmosSrc, vmCtx, { filename: "site/assets/cosmos.js" });
vm.runInContext(analyticsSrc, vmCtx, { filename: "site/assets/analytics.js" });
vm.runInContext(workbenchSrc, vmCtx, { filename: "site/assets/workbench.js" });
vm.runInContext(searchIdxSrc, vmCtx, { filename: "site/assets/search-idx.js" });
vm.runInContext(supplementsUiSrc, vmCtx, { filename: "site/assets/supplements.js" });
vm.runInContext(supplementsDataSrc, vmCtx, { filename: "site/data/supplements.js" });
for (const b of idxBucketsSrc) {
  vm.runInContext(b.src, vmCtx, { filename: `site/data/idx/idx_${b.hex}.js` });
}

const idx = sandbox.SCIHIST_INDEX;
assert.ok(idx && Array.isArray(idx.nodes) && idx.nodes.length >= 766, `SCIHIST_INDEX nodes expected >= 766, got ${idx?.nodes?.length}`);
assert.ok(Array.isArray(idx.edges) && idx.edges.length >= 1400, `SCIHIST_INDEX edges expected >= 1400, got ${idx?.edges?.length}`);
assert.ok(i18nStore.en && Object.keys(i18nStore.en.nodes_meta || {}).length >= 766, "EN i18n overlay incomplete");
assert.equal(sandbox.SCIHIST_SEARCH.getLoadedBucketCount(), 16, "Expected all 16 VLQ index buckets loaded");

for (const [name, methods] of [
  ["SCIHIST_TIMELINE", ["init", "renderTimeline", "renderTimelineMinimap", "hideTlHoverCard", "getLastBaseW"]],
  ["SCIHIST_GRAPH", ["init", "renderFocusGraph", "renderForceGraph", "stopForceGraph"]],
  ["SCIHIST_COSMOS", ["init", "renderCosmos", "stopCosmos"]],
  ["SCIHIST_ANALYTICS", ["init", "computeNiceAxis", "computeAnalyticsData", "renderAnalytics"]],
  [
    "SCIHIST_WORKBENCH",
    ["init", "loadStore", "setEntry", "getEntry", "buildCsv", "buildTopicMarkdown", "buildPathMarkdown", "exportPatchJson", "importPatchJson"],
  ],
  ["SCIHIST_SEARCH", ["init", "fnv1aBucket", "decodeVlqPostings", "extractTerms", "searchSync", "searchAsync", "getLoadedBucketCount"]],
  ["SCIHIST_SUPPLEMENTS_UI", ["init", "ensureLoaded", "mountDrawerSupplements", "getItemsForNode", "getTotalCount"]],
]) {
  assert.ok(sandbox[name], `Missing window.${name}`);
  for (const m of methods) {
    assert.equal(typeof sandbox[name][m], "function", `Missing window.${name}.${m}()`);
  }
}

// 4. Smoke render Timeline, FocusGraph, Analytics, and Workbench Exporters
const TAX = idx.taxonomy;
const NODE_MAP = new Map(idx.nodes.map((n) => [n.id, n]));
const DISC_MAP = new Map(TAX.disciplines.map((d) => [d.id, d]));
const ERA_MAP = new Map(TAX.eras.map((e) => [e.id, e]));
const KIND_MAP = new Map(TAX.node_kinds.map((k) => [k.id, k]));
const IMPACT_MAP = new Map(TAX.impact_domains.map((d) => [d.id, d]));
const REGION_MAP = new Map(TAX.regions.map((r) => [r.id, r]));
const REL_MAP = new Map(TAX.relation_types.map((r) => [r.id, r]));
const ACTIVE_DISCIPLINES = TAX.disciplines.filter((d) => d.status === "active");

const era02PhysNodes = idx.nodes.filter((n) => n.primary_discipline === "physics" && n.era_id === "era-02");
const sampleNodes = era02PhysNodes.slice(0, 20);
const sampleSet = new Set(sampleNodes.map((n) => n.id));
const sampleEdges = idx.edges.filter((e) => sampleSet.has(e.source) && sampleSet.has(e.target));

const state = {
  lang: "zh",
  disciplineId: "all",
  eraId: "all",
  mainView: "timeline",
  graphSubView: "focus",
  timelineGroup: "kind",
  timelineDensity: "auto",
  timelineZoom: 1.0,
  showSupplementaryLanes: false,
  selectedId: sampleNodes[0].id,
  expandedClusters: new Set(),
  mobileExpandedEras: new Set(),
  pendingTimelineScrollId: null,
};

const sharedCtx = {
  ACTIVE_DISCIPLINES,
  DISC_MAP,
  DOCS: docsStore,
  ERA_MAP,
  I18N_INDEX: i18nStore,
  IDX: idx,
  IMPACT_MAP,
  KIND_MAP,
  NODE_MAP,
  REGION_MAP,
  REL_MAP,
  TAX,
  closeMobileDrawer: () => {},
  drawerEl: elRegistry.get("detailDrawer"),
  escapeHtml: (s) => String(s ?? ""),
  fmtYearTickLoc: (y) => String(y),
  getClusterKeyForNode: (lane, n) => `${lane}::${n.era_id}::0`,
  getEffectiveTier: () => 2,
  getEraTitleForDisc: (e) => e.title,
  getFilteredNodes: () => sampleNodes,
  isEn: () => state.lang === "en",
  isMobileLayout: () => false,
  locDiscLabel: (d) => d?.label || "",
  locDoc: (n) => docsStore[n.id] || null,
  locEdge: (e) => ({ label: e.label || "", note: e.note || "" }),
  locEraRange: (e) => e.range_label || "",
  locImpactLabel: (d) => d?.label || "",
  locKindLabel: (k) => k?.label || "",
  locRegionLabel: (r) => r?.label || "",
  locRelLabel: (r) => r?.label || "",
  locShortYear: (n) => n.year_display || String(n.year),
  locSubTitle: (n) => n.english_title || "",
  locSummary: (n) => n.summary || "",
  locTitle: (n) => n.title || "",
  locYear: (n) => n.year_display || String(n.year),
  renderDisciplineRibbon: () => {},
  renderDrawer: () => {},
  renderEraRibbon: () => {},
  renderFilters: () => {},
  renderHeaderStats: () => {},
  renderMain: () => {},
  renderTabs: () => {},
  selectNode: () => {},
  shortEraLabel: (e) => e.title || e.id,
  showToast: () => {},
  state,
  syncUrl: () => {},
  t: (k) => k,
};

sandbox.SCIHIST_TIMELINE.init(sharedCtx);
sandbox.SCIHIST_TIMELINE.renderTimeline(sampleNodes, sampleEdges);
assert.ok(elRegistry.get("canvasHost").innerHTML.length > 100, "Timeline render produced empty HTML");

sandbox.SCIHIST_GRAPH.init(sharedCtx);
sandbox.SCIHIST_GRAPH.renderFocusGraph(sampleNodes, sampleEdges);
assert.ok(elRegistry.get("canvasHost").innerHTML.length > 100, "FocusGraph render produced empty HTML");
sandbox.SCIHIST_GRAPH.stopForceGraph();

sandbox.SCIHIST_COSMOS.init(sharedCtx);
sandbox.SCIHIST_COSMOS.stopCosmos();

// Analytics verification: 6x8 matrix sum must equal full corpus node count
sandbox.SCIHIST_ANALYTICS.init(sharedCtx);
const anaData = sandbox.SCIHIST_ANALYTICS.computeAnalyticsData(idx.nodes, idx.edges, ACTIVE_DISCIPLINES, TAX.eras, TAX.regions);
const matrixSum = Object.values(anaData.discTotals).reduce((a, b) => a + b, 0);
assert.equal(matrixSum, idx.nodes.length, `Analytics 6x8 matrix sum (${matrixSum}) != total nodes (${idx.nodes.length})`);
sandbox.SCIHIST_ANALYTICS.renderAnalytics(sampleNodes, sampleEdges);
const anaHtml = elRegistry.get("canvasHost").innerHTML;
assert.ok(anaHtml.includes("<svg") && anaHtml.includes("ana-matrix-table"), "Analytics render missing SVG or matrix table");

// Workbench verification: Notes persistence, JSON patch round-trip, BOM CSV, MD + BIB export
sandbox.SCIHIST_WORKBENCH.init(sharedCtx);
const testId = sampleNodes[0].id;
sandbox.SCIHIST_WORKBENCH.setEntry(testId, { status: "read", note: "Key scientific revolution milestone." });
assert.equal(sandbox.SCIHIST_WORKBENCH.getEntry(testId).status, "read");
const patchText = sandbox.SCIHIST_WORKBENCH.exportPatchJson();
assert.ok(patchText.includes("science-history-workspace-patch.v1"), "Patch schema missing");
const importedCnt = sandbox.SCIHIST_WORKBENCH.importPatchJson(patchText);
assert.equal(importedCnt, 1, "Patch round-trip import count mismatch");

const csvOut = sandbox.SCIHIST_WORKBENCH.buildCsv(sampleNodes);
assert.ok(csvOut.startsWith("\uFEFF"), "CSV must start with UTF-8 BOM");
assert.ok(csvOut.includes("Key scientific revolution milestone."), "CSV missing personal note column");

const topicMd = sandbox.SCIHIST_WORKBENCH.buildTopicMarkdown(sampleNodes);
assert.ok(topicMd.includes("## 参考文献索引（BIB）"), "Topic Markdown export missing auto-assembled BIB bibliography");

const firstEdge = sampleEdges[0];
assert.ok(firstEdge, "Expected at least one edge inside era-02 physics sample");
const pathMd = sandbox.SCIHIST_WORKBENCH.buildPathMarkdown([firstEdge.source, { edge: firstEdge, reverse: false, nodeId: firstEdge.target }]);
assert.ok(pathMd.includes("## 参考文献索引（BIB）"), "Path Markdown export missing auto-assembled BIB bibliography");

// P2 Verification 1: Bilingual 16-bucket VLQ inverted index search & latency < 50 ms
sandbox.SCIHIST_SEARCH.init(sharedCtx);
const searchBench = {};
for (const [query, expectedId] of [
  ["牛顿", "sci-newton"],
  ["Newton", "sci-newton"],
  ["喀拉拉", "brk-math-kerala-infinite-series"],
  ["Quantum Hall", "brk-phys-quantum-hall-effect"],
  ["Langlands", "brk-math-langlands-correspondence"],
  ["Al-Biruni", "brk-astro-al-biruni-earth-radius"],
]) {
  const out = sandbox.SCIHIST_SEARCH.searchSync(query);
  assert.ok(out.results.length > 0, `Search returned empty for '${query}'`);
  assert.ok(
    out.results.some((r) => r.id === expectedId),
    `Search for '${query}' expected '${expectedId}' in top 8, got: ${out.results.map((r) => r.id).join(", ")}`
  );
  assert.ok(out.latencyMs < 50, `Search latency for '${query}' exceeded 50 ms: ${out.latencyMs} ms`);
  searchBench[query] = out.latencyMs;
}

// P2 Verification 2: Primary source excerpts & diagram supplements layer
sandbox.SCIHIST_SUPPLEMENTS_UI.init(sharedCtx);
const suppTotal = sandbox.SCIHIST_SUPPLEMENTS_UI.getTotalCount();
assert.equal(suppTotal, 18, `Expected 18 primary source supplements, got ${suppTotal}`);
const suppSlot = makeEl("drawerSupplementsSlot");
state.selectedId = "brk-principia";
sandbox.SCIHIST_SUPPLEMENTS_UI.mountDrawerSupplements("brk-principia", suppSlot, () => {});
assert.ok(suppSlot.innerHTML.includes("supp-card"), "Supplements slot failed to render .supp-card for brk-principia");

const idxTotalBytes = idxBucketsSrc.reduce((s, b) => s + fileSize(`data/idx/idx_${b.hex}.js`), 0);

console.log(
  JSON.stringify(
    {
      status: "PASS",
      nodes: idx.nodes.length,
      edges: idx.edges.length,
      en_nodes: Object.keys(i18nStore.en.nodes_meta).length,
      supplements: suppTotal,
      analytics_matrix_sum: matrixSum,
      polymaths: anaData.polymaths.length,
      search_latency_ms: searchBench,
      budgets: {
        index_html_bytes: htmlBytes,
        app_css_bytes: cssBytes,
        i18n_ui_js_bytes: fileSize("assets/i18n-ui.js"),
        timeline_js_bytes: fileSize("assets/timeline.js"),
        graph_js_bytes: fileSize("assets/graph.js"),
        cosmos_js_bytes: fileSize("assets/cosmos.js"),
        analytics_js_bytes: fileSize("assets/analytics.js"),
        workbench_js_bytes: fileSize("assets/workbench.js"),
        search_idx_js_bytes: fileSize("assets/search-idx.js"),
        supplements_ui_js_bytes: fileSize("assets/supplements.js"),
        supplements_data_js_bytes: fileSize("data/supplements.js"),
        idx_16_buckets_total_bytes: idxTotalBytes,
      },
    },
    null,
    2
  )
);
