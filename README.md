# History of Science Workbench · 科学发展史工作台

**English** · [简体中文 (Chinese)](./README_ZH.md)

**History of Science Workbench** is a zero-dependency, offline-capable interactive atlas and knowledge graph for exploring the evolution of human science from Antiquity to the 21st century.

> **Open Live Workbench (English UI) →** [https://michae1980.github.io/science-history/?lang=en](https://michae1980.github.io/science-history/?lang=en)  
> **中文版在线访问 →** [https://michae1980.github.io/science-history/?lang=zh](https://michae1980.github.io/science-history/?lang=zh)

> [!NOTE]
> **Editorial Philosophy (Dual-Layer Design):** Every entry pairs a default-expanded **Narrative Layer** (written for curious readers with a high-school to undergraduate STEM background—focusing on problem context, experimental logic, and conceptual leaps without heavy derivations) with a collapsible **Scholarly Apparatus** (A/B/C confidence grades, historiographical priority disputes, and primary archival citations).

---

## Why It's Fun to Explore

Have you ever wondered while reading science or history:

- *"How does a continuous chain of ideas connect Copernicus, Galileo, and Newton's Principia all the way to Maxwell's fields, Einstein's general relativity, and LIGO's detection of gravitational waves?"*
- *"How did ancient alchemy, Boyle's corpuscles, and Lavoisier's quantitative balance evolve into Mendeleev's periodic table, quantum bonding, and AI-driven protein folding?"*
- *"Which towering scientists bridged multiple disciplines—and what were their exact contemporaries discovering at the very same moment in history?"*

**History of Science Workbench** brings together **6 major scientific disciplines** (Physics, Mathematics, Biology, Chemistry, Astronomy & Earth Sciences, and Computer & Information Science) across **8 historical eras** into one single-connected knowledge graph:

| Metric | Current Coverage |
| --- | --- |
| **Total Entities** | **752** (393 Scientists · 186 Breakthroughs · 67 Concepts · 45 Milestones · 61 Cross-Domain Impacts) |
| **Knowledge Links** | **1,372** (Evolutionary Lineage, Experimental Verification, Priority Debates & Cross-Disciplinary Radiation) |
| **Scientist Stature Gradient** | Physics **97** · Mathematics **81** · Biology **65** · Chemistry **56** · Astronomy & Earth **50** · Computer & Info **44** |
| **Impact Domains** | **10 / 10** (6 Cross-Science Domains + Engineering, Medicine, Geopolitics & Philosophy) |
| **Visual Archive** | **410** localized public-domain portraits & plates + **55** bilingual SVG concept diagrams |
| **Languages** | **English** & **Simplified Chinese** (`EN / 中文` instant switch + extensible `data/i18n/<lang>/` overlay architecture) |

---

## Core Interactive Views

### 1. 3D Cosmic River of History (`3D Cosmos`)
- **Try It Live →** [Launch 3D Cosmic River (All Sciences, English)](https://michae1980.github.io/science-history/?view=cosmos&discipline=all&era=all&lang=en)
- Built on a zero-dependency HTML5 Canvas 3D engine, the 8 eras unfold as an organic, meandering cosmic river flowing from narrower ancient headwaters to a broad modern delta.
- In **All Sciences** mode, the 6 disciplines weave around the full 360° circumference as interwoven helical currents; in **Single-Discipline** mode, entities layer radially by role while stars scatter organically through the stream.
- Hover or click any star to trigger the golden **Same-Era Wave** ring, inspect its contemporaries, and smoothly fly the camera into place.

### 2. Multi-Density Elastic Timeline & Density Minimap (`Timeline`)
- **Try It Live →** [Explore Full-History Panorama](https://michae1980.github.io/science-history/?view=timeline&discipline=all&era=all&lang=en) · [Relativity & Quantum Era (1895–1932)](https://michae1980.github.io/science-history/?view=timeline&discipline=physics&era=era-05&lang=en)
- Switch smoothly between **Core (L1) / Key (L2) / All (L3)** density tiers, click inline cluster pills (`+N more`) to expand dense decades in place, toggle **Elastic Density** vs. **Linear Years**, and scrub or resize the bottom density minimap.
- Group swimlanes by **Entity Kind**, **Impact Domain**, or **Discipline**.

### 3. Focus Graph, Global Force Graph & Shortest-Path Tracer (`Graph` & `Path`)
- **Try It Live →** [Focus Graph: Newton's *Principia*](https://michae1980.github.io/science-history/?view=focus&discipline=all&era=all&node=brk-principia&lang=en) · [Focus Graph: Albert Einstein](https://michae1980.github.io/science-history/?view=focus&discipline=all&era=all&node=sci-einstein&lang=en)
- **Focus Graph**: Places upstream origins & authors on the left, the active entity in the center, downstream derivatives & cross-domain radiation on the right, and priority disputes / contemporaries below.
- **Global Force Graph**: Interactive Canvas physics simulation with repulsion & link-distance controls, node dragging, and touch pinch-zoom.
- **Cross-Era Path Finder**: Breadth-first search (BFS) traces the shortest evolutionary chain between any two entities across millennia and disciplines.

### 4. Sortable Entity Directory & Bilingual Search (`Directory`)
- Sort all 752 entities by chronological order, connection degree, or entity type; search seamlessly across Chinese & English names, theorems, treatises, and aliases (e.g., `Dirac`, `Principia`, `CRISPR`, `Langlands`, `LIGO`).

---

## Controls & Shareable Deep Links

### Interactive Controls

| View | Action | Effect |
| --- | --- | --- |
| **3D Cosmos** | Drag vertically / horizontally | Roll the cosmic river / adjust oblique viewing angle |
| **3D Cosmos** | `Shift` + Drag or Horizontal Scroll | Glide smoothly along the time axis from Antiquity to 21st Century |
| **3D Cosmos** | Vertical Scroll / Pinch | Zoom in and out |
| **Timeline** | Drag minimap brush / edge handles | Pan across eras or zoom the active time window |
| **Global** | `Esc` | Close active drawer, filter popover, or image lightbox |

### Shareable URL Parameters

| Parameter | Values | Example |
| --- | --- | --- |
| `lang` | `en` \| `zh` | `?lang=en` |
| `view` | `timeline` \| `cosmos` \| `focus` \| `graph` \| `directory` | `?view=cosmos&lang=en` |
| `discipline` | `all` \| `physics` \| `mathematics` \| `biology` \| `chemistry` \| `astronomy_earth` \| `computer_info` | `?discipline=physics&lang=en` |
| `era` | `all` \| `era-01` .. `era-08` | `?era=era-05&lang=en` |
| `node` | Any entity ID (e.g. `sci-einstein`, `brk-principia`, `sci-dirac`) | `?view=focus&node=sci-dirac&lang=en` |

---

## Quickstart & Local Build

Only **Python 3.9+** (standard library, zero third-party packages) is required.

```bash
# 1. Clone the repository
git clone https://github.com/Michae1980/science-history.git
cd science-history

# 2. Build static shards, i18n packs & PWA cache manifest, then run full quality gate
python3 scripts/build_site.py && python3 scripts/validate.py

# 3. Preview locally (either open site/index.html directly via file://, or run a local server)
python3 -m http.server 8080 -d site
```

> [!TIP]
> **Zero-Server Offline Mode:** All data and language packs compile into `<script>` callback shards (`site/data/*.js` and `site/data/i18n/*.js`) with zero `fetch()` calls to local JSON—so double-clicking `site/index.html` works offline in any browser with zero CORS errors.

### Useful Scripts

| Command | Purpose |
| --- | --- |
| `python3 scripts/build_site.py` | Compiles `data/` & `data/i18n/` into static JS shards, renders `site/index.html`, and hashes `site/sw.js` |
| `python3 scripts/validate.py` | Runs full gate: v2 JSON Schema, single-connectivity check, era year bounds, media integrity, JS syntax (`node --check`) |
| `python3 scripts/fetch_media.py --strict` | Localizes all 410 public-domain portraits & historical plates from Wikimedia Commons / Wikipedia |

---

## Extending the Workbench (Architecture & Contributing)

Contributions, historical refinements, and new language packs are always welcome.

- **Single Source of Truth**: Always edit `prototype/template.html` (never hand-edit generated `site/index.html`).
- **Adding Scientists / Breakthroughs**: Add nodes and same-discipline edges in `data/<discipline>/era-XX-*.json` (cross-discipline links belong in `data/cross-discipline/`). Every `confidence: "A"` entry requires at least one `level: "A"` primary citation.
- **Adding a New Language (e.g., Japanese, French, German)**: Drop a new folder `data/i18n/<lang>/` containing `taxonomy.json` and domain overlay JSONs, register UI labels in `UI_I18N` inside `prototype/template.html`, and run `python3 scripts/build_site.py`—the builder compiles and caches the new language automatically.
- **Before Opening a PR**: Run `python3 scripts/build_site.py && python3 scripts/validate.py` and confirm `errors: 0, warnings: 0`.

### Project Layout

```text
science-history/
├── .github/workflows/deploy-pages.yml    # Automated build, validation & GitHub Pages deployment
├── README.md                             # English overview (default)
├── README_ZH.md                          # Simplified Chinese overview
├── schema/                               # Taxonomy & v2 JSON Schema contracts
├── data/
│   ├── physics/ .. computer_info/        # 6 disciplines × 8 eras canonical JSON packs
│   ├── cross-discipline/                 # Cross-disciplinary bridge edge packs
│   └── i18n/en/                          # Full English overlay packs (752 nodes, 1,372 edges)
├── prototype/                            # Single-source HTML template, 410 local media & PWA files
├── scripts/                              # Zero-dependency build, validate & media scripts
└── site/                                 # Compiled static site (GitHub Pages root)
```

---

## Credits & Data Provenance

- Historical portraits and archival plates are sourced from **Wikimedia Commons** and **Wikipedia** under public-domain or open Creative Commons licenses, with per-item attribution shown inside every detail card and lightbox.
- Biographical & scholarly metadata cross-references standard history-of-science monographs, **Nobel Prize Open Data**, and the **Stanford Encyclopedia of Philosophy (SEP)**.
