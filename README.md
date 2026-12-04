# 科学发展史 · 脉络与跨领域影响工作台（物理学、化学全八时代已上线）

纯静态、离线可用的科学史交互工作台。以时间演进为骨架、以实体关联为网络，重点展现重大科学突破的问题背景、核心科学图景、承前启后脉络，以及向其他自然科学（化学、生物学、数学、天文学与地球科学、计算机与信息科学）与外部领域（工程与材料、医学与健康、军事与地缘、哲学与世界观）的重大辐射。

> 当前已贯通**物理学**与**化学**全史八大时代（远古–至今，全库 **263 个实体、496 条关联边**，10/10 影响域全覆盖），并按 GB/T 13745-2009、OECD FORD（2015）与国际科学史学会 IsisCB 规范统一六大学科板块扩展接口；实时收录规模以页面展示为准。

## 核心特性

- **多学科扩展 + 八大时代全景**：
  - 顶部学科切换条与八大时代色带协同工作，支持单时代精读与全史分段全景浏览；新学科按规范放入 `data/<discipline>/` 并运行构建即自动上线。
- **双模式协同视图 + 实体目录**：
  - **⏳ 时间脉络视图**：按「科学家 → 研究成果 → 科学概念」主干三层 + 可折叠「关键事件 / 跨领域影响」补充层排布，或按影响域/学科板块分组，自动防重叠并支持悬停/点击高亮上下游关联弧。
  - **🕸 关系图谱视图**：内置 **◎ 聚焦关联**（左前置渊源 → 中当前焦点 → 右后续衍生与跨领域辐射；下方独立呈现学术论争与同期平行呼应）与 **🌐 全局力导向图谱**（零依赖 HTML5 Canvas 物理引擎，支持斥力/距离调节、拖拽与缩放）。
  - **📋 实体目录**：支持按年代、实体类型与关联度排序并一键定位。
- **B 类分层阅读体验**：
  - **科普主线层（默认展开）**：面向具备高中至大学通识理科背景的深度科普读者，讲清物理/科学直觉、实验逻辑与思想跃迁，省略繁琐数学推导。
  - **学术考据与争议层（按需展开）**：保留 A/B/C 三级置信度、史学争议对照与参考文献清单。
- **智能检索与脉络追溯**：支持中英文姓名/定律/原著模糊匹配与简称联想（如 `Einstein`、`Principia`、`弹道`、`细胞`、`LIGO`），以及任意两实体间的广度优先（BFS）最短关联路径追溯。
- **零依赖纯静态离线**：Python 3 标准库构建与校验，静态数据按 `(discipline, era_id)` 自动分片并通过 JS 回调注入，支持双击 `site/index.html` 离线打开，并支持 PWA 安装。

## 目录结构

```text
science-history/
├── .gitignore
├── .github/
│   └── workflows/
│       └── deploy-pages.yml               # 构建、校验与 GitHub Pages 自动部署工作流
├── README.md
├── schema/
│   ├── science-history.v2.schema.json     # 多学科与跨学科关联包 JSON Schema 契约
│   ├── physics-history.v1.schema.json     # 首期物理学 v1 契约（向后兼容保留）
│   └── taxonomy.v1.json                   # 多学科板块、八大时代（含分学科标题/界标）、实体、影响域与词典
├── data/
│   ├── physics/era-01..08-*.json          # 物理学全史八大时代分册（148 节点）
│   ├── chemistry/era-01..08-*.json        # 化学全史八大时代分册（115 节点）
│   └── cross-discipline/                  # 跨学科桥接关联包（含 physics-chemistry-links.json 等）
├── prototype/
│   ├── template.html                      # 前端唯一源码模板
│   ├── assets/                            # 本地离线肖像、手稿版画与双语矢量 SVG 概念图
│   └── pwa/                               # PWA 配置、Service Worker 模板与图标
├── scripts/
│   ├── fetch_media.py                     # 公有领域历史影像本地化脚本
│   ├── build_site.py                      # 多学科静态分片与 PWA 哈希清单构建脚本
│   └── validate.py                        # 连通性、Schema、图文、隐私与产物门禁脚本
└── site/                                  # 构建输出的纯静态站点（含 .nojekyll）
```

## 本地构建与运行

```bash
# 1. 重建静态站点与分片数据并执行全量校验（仅需 Python 3.9+）
python3 scripts/build_site.py && python3 scripts/validate.py

# 2. 离线打开
# 直接用浏览器打开 site/index.html，或启动本地静态服务体验 PWA：
python3 -m http.server 8080 -d site
```

## 在线访问与 GitHub Pages 部署

- **在线站点**：`https://michae1980.github.io/science-history/`
- **GitHub 仓库**：`https://github.com/Michae1980/science-history`
- **自动部署**：每次向 `main` 分支推送代码时，`.github/workflows/deploy-pages.yml` 会自动执行 `python3 scripts/build_site.py` 与 `python3 scripts/validate.py`，校验零错误后将 `./site` 发布至 GitHub Pages。
