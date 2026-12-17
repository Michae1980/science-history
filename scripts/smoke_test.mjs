#!/usr/bin/env node
/**
 * Zero-dependency Node VM smoke test for Science History Workbench.
 * Verifies:
 *  1. Built site artifacts & size budgets (index.html <= 120 KB, app.css <= 80 KB)
 *  2. SVG Sprite, #siteNavDock, lazy cosmos loader, and zero fetch() calls
 *  3. Data index + EN i18n overlay loading in VM
 *  4. Modular view engines (SCIHIST_TIMELINE, SCIHIST_GRAPH, SCIHIST_COSMOS) API & render smoke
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
const indexSrc = readUtf8("data/index.js");
const enIndexSrc = readUtf8("data/i18n/en_index.js");
const swSrc = readUtf8("sw.js");

const htmlBytes = fileSize("index.html");
const cssBytes = fileSize("assets/app.css");
assert.ok(htmlBytes <= 120 * 1024, `site/index.html exceeds 120 KB budget: ${htmlBytes}`);
assert.ok(cssBytes <= 80 * 1024, `site/assets/app.css exceeds 80 KB budget: ${cssBytes}`);

// 2. Structural & offline guarantees
assert.ok(html.includes('href="assets/app.css"'), "index.html must link assets/app.css");
assert.ok(html.includes('id="uiSprite"'), "index.html must include monochrome SVG sprite #uiSprite");
assert.ok(html.includes('id="siteNavDock"'), "index.html must include #siteNavDock");
assert.ok(html.includes('src="assets/timeline.js"'), "index.html must load assets/timeline.js");
assert.ok(html.includes('src="assets/graph.js"'), "index.html must load assets/graph.js");
assert.ok(html.includes('sc.src = "assets/cosmos.js"'), "index.html must lazy-load assets/cosmos.js");
assert.ok(!html.includes('<script src="assets/cosmos.js"'), "cosmos.js should be lazy-loaded, not eagerly inlined");
assert.ok(html.includes('scihist_nav_dock_v1'), "Nav dock localStorage key missing");
assert.ok(html.includes('params.get("discipline") || params.get("disc")'), "URL discipline alias support missing");
assert.ok(html.includes('params.get("density") || params.get("tier")'), "URL density alias support missing");
assert.ok(html.includes('params.get("node") || params.get("focus")'), "URL node alias support missing");
assert.ok(css.includes(".site-nav-dock"), "app.css missing .site-nav-dock styles");
assert.ok(css.includes(".ui-icon"), "app.css missing .ui-icon styles");
assert.ok(swSrc.includes("./assets/app.css"), "sw.js missing ./assets/app.css");
assert.ok(swSrc.includes("./assets/i18n-ui.js"), "sw.js missing ./assets/i18n-ui.js");
assert.ok(swSrc.includes("./assets/timeline.js"), "sw.js missing ./assets/timeline.js");
assert.ok(swSrc.includes("./assets/graph.js"), "sw.js missing ./assets/graph.js");
assert.ok(swSrc.includes("./assets/cosmos.js"), "sw.js missing ./assets/cosmos.js");

for (const [label, src] of [
  ["index.html", html],
  ["assets/timeline.js", timelineSrc],
  ["assets/graph.js", graphSrc],
  ["assets/cosmos.js", cosmosSrc],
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
      toggle: (x, force) => (force === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : force ? cls.add(x) : cls.delete(x)),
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
]);

const i18nStore = {};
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
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.SCIHIST_REGISTER_I18N_INDEX = (lang, payload) => {
  i18nStore[lang] = payload;
};
sandbox.innerWidth = 1440;
sandbox.innerHeight = 900;
sandbox.addEventListener = () => {};

const vmCtx = vm.createContext(sandbox);
vm.runInContext(indexSrc, vmCtx, { filename: "site/data/index.js" });
vm.runInContext(enIndexSrc, vmCtx, { filename: "site/data/i18n/en_index.js" });
vm.runInContext(i18nUiSrc, vmCtx, { filename: "site/assets/i18n-ui.js" });
vm.runInContext(timelineSrc, vmCtx, { filename: "site/assets/timeline.js" });
vm.runInContext(graphSrc, vmCtx, { filename: "site/assets/graph.js" });
vm.runInContext(cosmosSrc, vmCtx, { filename: "site/assets/cosmos.js" });

const idx = sandbox.SCIHIST_INDEX;
assert.ok(idx && Array.isArray(idx.nodes) && idx.nodes.length >= 700, "SCIHIST_INDEX nodes missing");
assert.ok(Array.isArray(idx.edges) && idx.edges.length >= 1300, "SCIHIST_INDEX edges missing");
assert.ok(i18nStore.en && Object.keys(i18nStore.en.nodes_meta || {}).length >= 700, "EN i18n overlay incomplete");

// Verify modular APIs
for (const [name, methods] of [
  ["SCIHIST_TIMELINE", ["init", "renderTimeline", "renderTimelineMinimap", "hideTlHoverCard", "getLastBaseW"]],
  ["SCIHIST_GRAPH", ["init", "renderFocusGraph", "renderForceGraph", "stopForceGraph"]],
  ["SCIHIST_COSMOS", ["init", "renderCosmos", "stopCosmos"]],
]) {
  assert.ok(sandbox[name], `Missing window.${name}`);
  for (const m of methods) {
    assert.equal(typeof sandbox[name][m], "function", `Missing window.${name}.${m}()`);
  }
}

// 4. Execute Timeline & FocusGraph smoke render in VM
const TAX = idx.taxonomy;
const NODE_MAP = new Map(idx.nodes.map((n) => [n.id, n]));
const DISC_MAP = new Map(TAX.disciplines.map((d) => [d.id, d]));
const ERA_MAP = new Map(TAX.eras.map((e) => [e.id, e]));
const KIND_MAP = new Map(TAX.node_kinds.map((k) => [k.id, k]));
const IMPACT_MAP = new Map(TAX.impact_domains.map((d) => [d.id, d]));
const REGION_MAP = new Map(TAX.regions.map((r) => [r.id, r]));
const REL_MAP = new Map(TAX.relation_types.map((r) => [r.id, r]));

const sampleNodes = idx.nodes.slice(0, 30);
const sampleSet = new Set(sampleNodes.map((n) => n.id));
const sampleEdges = idx.edges.filter((e) => sampleSet.has(e.source) && sampleSet.has(e.target));

const state = {
  lang: "zh",
  disciplineId: "all",
  eraId: "all",
  mainView: "timeline",
  graphSubView: "focus",
  timelineLaneMode: "kind",
  timelineDensity: "auto",
  timelineZoom: 1.0,
  showSupplementaryLanes: false,
  selectedId: sampleNodes[0].id,
  expandedClusters: new Set(),
  mobileExpandedEras: new Set(),
  pendingTimelineScrollId: null,
};

const sharedCtx = {
  ACTIVE_DISCIPLINES: TAX.disciplines.filter((d) => d.status === "active"),
  DISC_MAP,
  ERA_MAP,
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
  isEn: () => state.lang === "en",
  isMobileLayout: () => false,
  locDiscLabel: (d) => d?.label || "",
  locEdge: (e) => ({ label: e.label || "", note: e.note || "" }),
  locEraRange: (e) => e.range_label || "",
  locImpactLabel: (d) => d?.label || "",
  locKindLabel: (k) => k?.label || "",
  locRelLabel: (r) => r?.label || "",
  locShortYear: (n) => n.year_display || String(n.year),
  locSubTitle: (n) => n.english_title || "",
  locSummary: (n) => n.summary || "",
  locTitle: (n) => n.title || "",
  locYear: (n) => n.year_display || String(n.year),
  renderDrawer: () => {},
  renderEraRibbon: () => {},
  renderFilters: () => {},
  renderHeaderStats: () => {},
  renderMain: () => {},
  renderTabs: () => {},
  selectNode: () => {},
  shortEraLabel: (e) => e.title || e.id,
  state,
  syncUrl: () => {},
  t: (k) => k,
};

sandbox.SCIHIST_TIMELINE.init(sharedCtx);
sandbox.SCIHIST_TIMELINE.renderTimeline(sampleNodes, sampleEdges);
assert.ok(elRegistry.get("canvasHost").innerHTML.length > 100, "Timeline render produced empty HTML");
assert.ok(sandbox.SCIHIST_TIMELINE.getLastBaseW() > 0, "Timeline getLastBaseW() must be positive");

sandbox.SCIHIST_GRAPH.init(sharedCtx);
sandbox.SCIHIST_GRAPH.renderFocusGraph(sampleNodes, sampleEdges);
assert.ok(elRegistry.get("canvasHost").innerHTML.length > 100, "FocusGraph render produced empty HTML");
sandbox.SCIHIST_GRAPH.stopForceGraph();

sandbox.SCIHIST_COSMOS.init(sharedCtx);
sandbox.SCIHIST_COSMOS.stopCosmos();

console.log(
  JSON.stringify(
    {
      status: "PASS",
      nodes: idx.nodes.length,
      edges: idx.edges.length,
      en_nodes: Object.keys(i18nStore.en.nodes_meta).length,
      budgets: {
        index_html_bytes: htmlBytes,
        app_css_bytes: cssBytes,
        timeline_js_bytes: fileSize("assets/timeline.js"),
        graph_js_bytes: fileSize("assets/graph.js"),
        cosmos_js_bytes: fileSize("assets/cosmos.js"),
      },
    },
    null,
    2
  )
);
