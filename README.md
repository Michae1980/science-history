# History of Science Workbench · 科学发展史工作台

**English** · [简体中文 (Chinese)](./README_ZH.md)

**An Interactive Knowledge Graph & 3D Cosmic River of Science from Antiquity to the 21st Century — Trace Ideas, Breakthroughs, Scientists, and Cross-Disciplinary Impact Across 6 Major Disciplines**

> **Play Live Workbench (English UI) →** https://michae1980.github.io/science-history/?lang=en  
> **中文版在线访问 →** https://michae1980.github.io/science-history/?lang=zh

---

## Why Explore the History of Science Workbench

Most timelines flatten scientific history into isolated dates, while encyclopedias scatter connected breakthroughs across disconnected articles. **History of Science Workbench** unites **all 6 major scientific disciplines** (Physics, Mathematics, Biology, Chemistry, Astronomy & Earth Sciences, and Computer & Information Science) across **all 8 historical eras** (Antiquity to Present) into a single-connected, zero-dependency interactive knowledge graph:

- **752 curated entities** (including **393 towering historical scientists**, weighted by historical stature across disciplines)
- **1,372 directed & parallel links** (evolutionary lineage, experimental verification, priority debates, and cross-disciplinary radiation)
- **10/10 impact domains** (from cross-science fertilization to engineering, medicine, geopolitics, and philosophy)
- **410 localized public-domain portraits & plates** + original bilingual SVG concept diagrams
- **Full English & Chinese bilingual UI** (`EN / 中文` one-click switch in the top bar)

---

## Core Interactive Views

### 1. 3D Cosmic River of History (`3D Cosmos`)
- **Try It Live →** [3D Cosmic River (All Sciences, English)](https://michae1980.github.io/science-history/?view=cosmos&discipline=all&era=all&lang=en)
- A zero-dependency HTML5 Canvas 3D meandering star river flowing from ancient headwaters to the broad modern delta, with 6 interwoven discipline currents, animated stardust motes, volumetric depth shells, and a golden **Same-Era Wave** ring on hover or selection.
- Drag vertically to roll the star river, drag horizontally to orbit, hold `Shift` + drag (or horizontal scroll) to glide across millennia, or click any era pill on the bottom rail to fly smoothly across time.

### 2. Multi-Density Elastic Timeline & Density Minimap (`Timeline`)
- **Try It Live →** [Full-History Timeline Panorama](https://michae1980.github.io/science-history/?view=timeline&discipline=all&era=all&lang=en)
- Switch between **Core / Key / All** semantic density levels, expand inline cluster pills (`+N more`) in place, toggle between **Elastic Density** and **Linear Years**, and scrub or resize the bottom density minimap across 8 eras.
- Group lanes by **Entity Kind** (Primary 3 + Collapsible Supplementary), **Impact Domain**, or **Discipline**.

### 3. Focus Graph, Force-Directed Graph & Shortest-Path Finder (`Graph` & `Path`)
- **Try It Live →** [Focus Graph: Newton Principia](https://michae1980.github.io/science-history/?view=focus&discipline=all&era=all&node=brk-principia&lang=en)
- **Focus Graph**: Visualizes upstream origins & authors on the left, the focused entity in the center, downstream lineage & cross-domain radiation on the right, and academic debates / contemporaries below.
- **Global Force Graph**: Interactive physics canvas with repulsion/distance sliders, drag, and touch pinch-zoom.
- **Cross-Era Path Finder**: Breadth-first search (BFS) traces the shortest evolutionary chain between any two entities across thousands of years and disciplines.

### 4. Dual-Layer Narrative & Scholarly Apparatus
- **Narrative Layer (Expanded by Default)**: Written for curious readers with a high-school to undergraduate STEM background—covering historical background, core scientific intuition, evolution chain, and external impact without heavy equations.
- **Scholarly Apparatus & Debates (Collapsible)**: Preserves **A / B / C** evidence confidence grades, historiographical priority disputes, and primary archival references.

---

## Shareable Deep Links

| Parameter | Example | Effect |
| --- | --- | --- |
| `lang` | `?lang=en` / `?lang=zh` | Switch between full English and Chinese editions |
| `view` | `?view=cosmos` / `timeline` / `focus` / `graph` / `directory` | Open a specific interactive view |
| `discipline` | `?discipline=all` / `physics` / `mathematics` / `biology` / `chemistry` / `astronomy_earth` / `computer_info` | Filter to All Sciences or a single discipline |
| `era` | `?era=all` / `era-01` .. `era-08` | Focus on a specific historical era |
| `node` | `?node=sci-einstein` / `brk-principia` / `sci-dirac` | Open and center on a specific entity |

---

## Project Structure

```text
science-history/
├── .github/workflows/deploy-pages.yml    # Automated build, validation & GitHub Pages CI/CD
├── README.md                             # English overview (default)
├── README_ZH.md                          # Simplified Chinese overview
├── schema/
│   ├── science-history.v2.schema.json    # Multi-discipline & cross-link JSON Schema
│   └── taxonomy.v1.json                  # 6 disciplines, 8 eras, entity kinds, impacts & branches
├── data/
│   ├── physics/era-01..08-*.json         # Physics (8 eras)
│   ├── mathematics/era-01..08-*.json     # Mathematics (8 eras)
│   ├── biology/era-01..08-*.json         # Biology (8 eras)
│   ├── chemistry/era-01..08-*.json       # Chemistry (8 eras)
│   ├── astronomy_earth/era-01..08-*.json # Astronomy & Earth Sciences (8 eras)
│   ├── computer_info/era-01..08-*.json   # Computer & Information Science (8 eras)
│   ├── cross-discipline/*.json           # Cross-disciplinary bridge edge packs
│   └── i18n/en/*.json                    # Extensible English overlay packs (752 nodes, 1,372 edges)
├── prototype/
│   ├── template.html                     # Single-source frontend template
│   ├── assets/                           # 410 local portraits/plates & SVG concept diagrams
│   └── pwa/                              # PWA manifest, Service Worker & icon
├── scripts/
│   ├── fetch_media.py                    # Public-domain portrait & historical plate localizer
│   ├── build_site.py                     # Zero-dependency static shard, i18n & PWA builder
│   └── validate.py                       # Schema, connectivity, media, JS syntax & quality gate
└── site/                                 # Generated static site (offline file:// & GitHub Pages)
```

## Local Build & Offline Preview

```bash
# 1. Build static shards & run full quality gate (Python 3.9+ only, zero third-party deps)
python3 scripts/build_site.py && python3 scripts/validate.py

# 2. Preview locally (works directly via file:// or local HTTP server for PWA)
python3 -m http.server 8080 -d site
```

## Live Site & Deployment

- **Live Workbench (English)**: https://michae1980.github.io/science-history/?lang=en
- **Live Workbench (Chinese)**: https://michae1980.github.io/science-history/?lang=zh
- **Repository**: https://github.com/Michae1980/science-history
- **CI/CD**: Every push to `main` triggers `.github/workflows/deploy-pages.yml`, running `build_site.py` and `validate.py` before deploying `./site` to GitHub Pages.
