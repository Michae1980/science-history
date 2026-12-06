# 科学发展史工作台 · History of Science Workbench

[English](./README.md) · **简体中文 (Chinese)**

**跨越远古至 21 世纪的六大学科交互式科学史知识图谱与 3D 历史星河——追溯思想演进、重大突破、核心科学家与跨领域辐射**

> **中文版在线访问 →** https://michae1980.github.io/science-history/?lang=zh  
> **Play Live Workbench (English UI) →** https://michae1980.github.io/science-history/?lang=en

---

## 项目简介

传统年表常将科学史拆成孤立年份，百科词条则把彼此呼应的重大突破分散在互不相连的页面里。**科学发展史工作台**以时间演进为骨架、以单连通知识图谱为网络，系统整合**物理学、数学、生物学、化学、天文学与地球科学、计算机与信息科学**六大学科 × **八大历史时代**（远古–至今）：

- **752 个精选实体**（含 **393 位历史核心科学家**，按历史地位梯度收录）
- **1,372 条关联边**（涵盖承前启后、实验验证、论争与优先权争议、跨领域辐射）
- **10/10 影响域全覆盖**（贯通基础科学交叉及工程材料、医学健康、军事地缘、哲学世界观）
- **410 帧本地公有领域历史肖像与图版** + 原创中英双语矢量 SVG 概念图
- **全站中英文双语即时切换**（顶栏 `EN / 中文` 一键切换，支持双语混合检索）

---

## 四大核心交互视图

### 1. 3D 历史星河（`3D 星空`）
- **在线体验 →** [进入 3D 历史星河（全科学史）](https://michae1980.github.io/science-history/?view=cosmos&discipline=all&era=all&lang=zh)
- 零依赖 HTML5 Canvas 3D 蜿蜒星河，从古代源头流向宽阔现代河口；六大学科按 360° 螺旋星流交织分布，叠加柔光星云河床、动态流线光带与流动星尘粒子，悬停或点击即可高亮金色「同年代星潮」并平滑飞转定位。

### 2. 多密度弹性时间脉络与迷你导航条（`时间脉络`）
- **在线体验 →** [浏览全史全景时间脉络](https://michae1980.github.io/science-history/?view=timeline&discipline=all&era=all&lang=zh)
- 支持 **主干 / 核心 / 全部** 三级语义密度切换、同年代聚合胶囊原地展开、弹性密度与线性年代双刻度切换，以及底部全史密度直方图迷你导航条；支持按实体类型、影响域或学科板块分组泳道。

### 3. 聚焦关联图谱、力导向图谱与跨时代路径追溯（`关系图谱` & `路径`）
- **在线体验 →** [聚焦枢纽：《自然哲学的数学原理》](https://michae1980.github.io/science-history/?view=focus&discipline=all&era=all&node=brk-principia&lang=zh)
- **聚焦关联**：左侧呈现前置渊源与提出者，中间锁定焦点，右侧展开后续衍生与跨领域辐射，下方单列学术论争与同期平行呼应。
- **全局力导向图谱**：支持斥力/距离滑块调节、拖拽与触控双指缩放。
- **跨时代路径追溯**：基于广度优先搜索（BFS）一键追踪任意两个跨学科、跨千年实体间的最短演进链。

### 4. B 类双层阅读体系
- **科普主线层（默认展开）**：面向高中至大学通识理科背景的深度科普读者，讲清问题背景、科学直觉、演进脉络与外部影响，省略繁琐数学推导。
- **学术考据与争议层（按需展开）**：保留 **A / B / C** 三级证据置信度、史学争议对照与一手参考文献。

---

## 可分享直达链接参数

| 参数 | 示例 | 作用 |
| --- | --- | --- |
| `lang` | `?lang=zh` / `?lang=en` | 切换中文版 / 全站英文版 |
| `view` | `?view=cosmos` / `timeline` / `focus` / `graph` / `directory` | 直达指定交互视图 |
| `discipline` | `?discipline=all` / `physics` / `mathematics` / `biology` / `chemistry` / `astronomy_earth` / `computer_info` | 切换全科学史或单学科板块 |
| `era` | `?era=all` / `era-01` .. `era-08` | 聚焦指定历史时代 |
| `node` | `?node=sci-einstein` / `brk-principia` / `sci-dirac` | 直达并高亮指定实体 |

---

## 目录结构

```text
science-history/
├── .github/workflows/deploy-pages.yml    # 构建、校验与 GitHub Pages 自动部署工作流
├── README.md                             # 英文默认介绍页
├── README_ZH.md                          # 简体中文介绍页
├── schema/
│   ├── science-history.v2.schema.json    # 多学科与跨学科关联包 JSON Schema 契约
│   └── taxonomy.v1.json                  # 六大学科、八大时代、实体、影响域与分支词典
├── data/
│   ├── physics/era-01..08-*.json         # 物理学八大时代分册
│   ├── mathematics/era-01..08-*.json     # 数学八大时代分册
│   ├── biology/era-01..08-*.json         # 生物学八大时代分册
│   ├── chemistry/era-01..08-*.json       # 化学八大时代分册
│   ├── astronomy_earth/era-01..08-*.json # 天文学与地球科学八大时代分册
│   ├── computer_info/era-01..08-*.json   # 计算机与信息科学八大时代分册
│   ├── cross-discipline/*.json           # 跨学科桥接关联包
│   └── i18n/en/*.json                    # 可扩展英文覆盖包（752 节点、1,372 边）
├── prototype/
│   ├── template.html                     # 前端唯一源码模板
│   ├── assets/                           # 410 帧本地肖像/图版与双语 SVG 概念图
│   └── pwa/                              # PWA 清单、Service Worker 与图标
├── scripts/
│   ├── fetch_media.py                    # 公有领域历史影像本地化脚本
│   ├── build_site.py                     # 零依赖多学科/多语言分片与 PWA 构建脚本
│   └── validate.py                       # Schema、连通性、图文、语法与质量门禁脚本
└── site/                                 # 构建产物（支持双击 file:// 离线打开与 GitHub Pages）
```

## 本地构建与离线预览

```bash
# 1. 重建静态分片并执行全量质量门禁（仅需 Python 3.9+，零第三方依赖）
python3 scripts/build_site.py && python3 scripts/validate.py

# 2. 本地离线预览（可直接双击 site/index.html，或启动本地服务体验 PWA）
python3 -m http.server 8080 -d site
```

## 在线访问与 GitHub Pages 部署

- **中文版直达**：https://michae1980.github.io/science-history/?lang=zh
- **英文版直达**：https://michae1980.github.io/science-history/?lang=en
- **GitHub 仓库**：https://github.com/Michae1980/science-history
- **自动部署**：每次向 `main` 分支推送代码时，`.github/workflows/deploy-pages.yml` 自动执行 `build_site.py` 与 `validate.py`，校验零错误后发布 `./site` 至 GitHub Pages。
