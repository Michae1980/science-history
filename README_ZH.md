# 科学发展史工作台 · History of Science Workbench

[English](./README.md) · **简体中文 (Chinese)**

**科学发展史工作台**是一款零依赖、可离线运行的交互式科学史知识图谱与 3D 星河工作台，系统呈现人类科学从远古至 21 世纪的思想演进与跨领域辐射。

> **中文版在线访问 →** [https://michae1980.github.io/science-history/?lang=zh](https://michae1980.github.io/science-history/?lang=zh)  
> **Open Live Workbench (English UI) →** [https://michae1980.github.io/science-history/?lang=en](https://michae1980.github.io/science-history/?lang=en)

> [!NOTE]
> **编写口径（B 类双层阅读设计）：** 每个条目均分为默认展开的**科普主线层**（面向具备高中至大学通识理科背景的深度科普读者，讲清问题背景、实验逻辑与科学直觉，省略繁琐公式推导）与按需展开的**学术考据与争议层**（保留 A/B/C 三级证据置信度、史学优先权争议对照与一手文献出处）。

---

## 为什么值得探索

阅读科学史或科普著作时，你是否曾好奇：

- *「从哥白尼、伽利略和牛顿《自然哲学的数学原理》，到麦克斯韦电磁场、爱因斯坦广义相对论与 LIGO 引力波探测，背后究竟连着怎样一条完整的思想演化链？」*
- *「古代炼金术、波义耳微粒论与拉瓦锡定量天平，如何一步步生长为门捷列夫元素周期表、量子化学键与 AI 蛋白质结构预测？」*
- *「哪些跨学科通才连通了物理、数学、化学与生命科学？在同一历史切片下，世界各地的科学家又在并行推进哪些突破？」*

**科学发展史工作台**将**物理学、数学、生物学、化学、天文学与地球科学、计算机与信息科学**六大学科 × **八大历史时代**整合为一张单连通知识网络：

| 维度 | 当前全库规模 |
| --- | --- |
| **收录实体** | **752**（393 位科学家 · 186 项研究成果 · 67 个科学概念 · 45 件关键事件 · 61 项跨领域影响） |
| **知识关联** | **1,372 条**（演进继承、实验验证、学术论争与优先权争议、跨学科辐射） |
| **科学家历史地位梯度** | 物理 **97** · 数学 **81** · 生物 **65** · 化学 **56** · 天文地学 **50** · 计算机 **44** |
| **辐射影响域** | **10 / 10**（6 大基础学科交叉 + 工程材料、医学健康、军事地缘、哲学世界观） |
| **本地图文档案** | **410 帧** 公有领域历史肖像/图版 + **55 张** 原创中英双语矢量 SVG 概念图 |
| **多语言支持** | **英语** 与 **简体中文**（顶栏 `EN / 中文` 一键切换，支持 `data/i18n/<lang>/` 持续扩展） |

---

## 四大核心交互视图

### 1. 3D 历史星河（`3D 星空`）
- **在线体验 →** [进入 3D 历史星河（全科学史）](https://michae1980.github.io/science-history/?view=cosmos&discipline=all&era=all&lang=zh)
- 基于零依赖 HTML5 Canvas 构建的 3D 蜿蜒星河：八大时代从较窄的古代源头奔涌至宽阔的现代河口，配备 32 层柔光星云河床、7 条螺旋流线光带与 120 颗流动星尘粒子。
- 「全科学史」视角下六大学科沿 360° 螺旋星流交织分布；「单学科」视角下按角色径向分层。悬停或点击任意星辰即可点亮金色**「同年代星潮」**波纹环，并平滑飞转定位。

### 2. 多密度弹性时间脉络与迷你导航条（`时间脉络`）
- **在线体验 →** [浏览全史全景时间脉络](https://michae1980.github.io/science-history/?view=timeline&discipline=all&era=all&lang=zh) · [相对论与量子革命（1895–1932）](https://michae1980.github.io/science-history/?view=timeline&discipline=physics&era=era-05&lang=zh)
- 支持 **主干 (L1) / 核心 (L2) / 全部 (L3)** 三级语义密度切换、同年代聚合胶囊原地展开、**弹性密度 / 线性年代**双刻度切换，以及底部全史密度直方图迷你导航条；支持按实体类型、影响域或学科板块分组泳道。

### 3. 聚焦关联、力导向图谱与跨时代路径追溯（`关系图谱` & `路径`）
- **在线体验 →** [聚焦枢纽：《自然哲学的数学原理》](https://michae1980.github.io/science-history/?view=focus&discipline=all&era=all&node=brk-principia&lang=zh) · [聚焦人物：爱因斯坦](https://michae1980.github.io/science-history/?view=focus&discipline=all&era=all&node=sci-einstein&lang=zh)
- **聚焦关联**：左列前置渊源与提出者、中列当前焦点、右列后续衍生与跨领域辐射、下方单列学术论争与同期平行呼应。
- **全局力导向图谱**：支持斥力/距离滑块调节、拖拽与触控双指缩放。
- **跨时代路径追溯**：基于广度优先搜索（BFS）一键追踪任意两实体间的最短演进路径。

### 4. 实体目录与中英双语全文检索（`目录`）
- 支持按年代、连通度或实体类型排序，支持中英文姓名、定律、原著与别名混合模糊检索（如 `狄拉克`、`Principia`、`CRISPR`、`朗兰兹`、`LIGO`）。

---

## 交互操作与可分享直达链接

### 常用交互

| 视图 | 操作 | 效果 |
| --- | --- | --- |
| **3D 历史星河** | 上下拖拽 / 左右拖拽 | 翻滚星河 / 调整斜向观察视角 |
| **3D 历史星河** | `Shift` + 拖拽 或 横向滚轮 | 沿时间轴从远古平滑漫游至 21 世纪 |
| **3D 历史星河** | 纵向滚轮 / 双指捏合 | 缩放星河视距 |
| **时间脉络** | 拖拽底部迷你导航框或左右边缘 | 平移或缩放当前浏览时间窗口 |
| **全局** | `Esc` | 关闭当前详情抽屉、筛选浮层或大图灯箱 |

### 可分享 URL 参数

| 参数 | 可选值 | 示例 |
| --- | --- | --- |
| `lang` | `zh` \| `en` | `?lang=zh` |
| `view` | `timeline` \| `cosmos` \| `focus` \| `graph` \| `directory` | `?view=cosmos&lang=zh` |
| `discipline` | `all` \| `physics` \| `mathematics` \| `biology` \| `chemistry` \| `astronomy_earth` \| `computer_info` | `?discipline=physics&lang=zh` |
| `era` | `all` \| `era-01` .. `era-08` | `?era=era-05&lang=zh` |
| `node` | 任意实体 ID（如 `sci-einstein`、`brk-principia`、`sci-dirac`） | `?view=focus&node=sci-dirac&lang=zh` |

---

## 快速开始与本地构建

仅需 **Python 3.9+** 标准库，无需安装任何第三方依赖。

```bash
# 1. 克隆仓库
git clone https://github.com/Michae1980/science-history.git
cd science-history

# 2. 构建静态分片、多语言包与 PWA 缓存清单，并运行全量门禁校验
python3 scripts/build_site.py && python3 scripts/validate.py

# 3. 本地预览（可直接双击 site/index.html 离线打开，或启动本地服务体验 PWA）
python3 -m http.server 8080 -d site
```

> [!TIP]
> **零服务离线可用**：所有数据包与多语言覆盖包均编译为 `<script>` 回调分片（`site/data/*.js` 与 `site/data/i18n/*.js`），不发起本地 JSON `fetch()`，双击 `site/index.html` 即可无跨域报错运行。

### 常用脚本说明

| 命令 | 作用 |
| --- | --- |
| `python3 scripts/build_site.py` | 编译 `data/` 与 `data/i18n/` 分片、生成 `site/index.html` 并注入 `site/sw.js` 哈希 |
| `python3 scripts/validate.py` | 执行全量门禁：v2 Schema、单连通性、年代边界、图文完整性与 JS 语法检查 |
| `python3 scripts/fetch_media.py --strict` | 从 Wikimedia Commons / Wikipedia 拉取并本地化全部 410 帧历史肖像与图版 |

---

## 扩展架构与参与贡献

欢迎提交历史考据补正、新增条目或扩展更多语种：

- **前端唯一源码**：修改界面请编辑 `prototype/template.html`，不要直接手改构建产物 `site/index.html`。
- **扩充实体与关联**：学科内条目与边写入 `data/<discipline>/era-XX-*.json`，跨学科连边放入 `data/cross-discipline/`；`confidence: "A"` 条目须包含至少一条 `level: "A"` 一手出处。
- **扩展新语种（如日语、法语、德语）**：在 `data/i18n/<lang>/` 放入 `taxonomy.json` 与领域覆盖包，并在 `prototype/template.html` 的 `UI_I18N` 注册界面词典，运行 `build_site.py` 即可自动编译上线。
- **提交前验收**：请确认 `python3 scripts/build_site.py && python3 scripts/validate.py` 输出 `errors: 0, warnings: 0`。

---

## 资料来源与版权说明

- 历史人物肖像与古籍图版均取材自 **Wikimedia Commons** 与 **Wikipedia** 公有领域或开源许可档案，每张卡片与大图灯箱均保留清晰出处标注。
- 学术背景与史学条目交叉核校自权威科学史专著、**Nobel Prize 开放数据** 与 **斯坦福哲学百科全书（SEP）**。
