# 跨学科桥接包目录（Cross-Discipline Bridge Packs）

本目录用于存放**跨学科演化关联包**，以在不复制科学家/概念实体、不破坏单学科时代分册结构的前提下，串联不同学科板块之间的直接继承、方法输出与协同突破。

## 文件命名与数据包结构

- 文件命名建议：`<discA>-<discB>-links.json`（例如 `physics-chemistry-links.json`、`physics-biology-links.json`、`math-physics-links.json`）。
- 遵循 `schema/science-history.v2.schema.json`：

```json
{
  "pack_kind": "cross_links",
  "title": "物理与化学跨学科演化关联包",
  "description": "连接原子论、热力学、量子化学与电化学之间的双向突破脉络。",
  "nodes": [],
  "edges": [
    {
      "id": "ec-01",
      "source": "brk-spectroscopy-quantum",
      "target": "chem-periodic-orbital",
      "relation_type": "built_on",
      "label": "量子力学解释周期律",
      "note": "泡利不相容原理与轨道量子化为门捷列夫元素周期表提供了电子壳层底层机制。"
    }
  ]
}
```

## 规范约定

1. **单一权威节点 ID（通才不重造节点）**：跨学科人物（如麦克斯韦、居里夫人、鲍林、图灵）只在主学科目录保存 1 份实体记录；另一学科需要呈现时，只需在该节点上添加 `disciplines: ["physics", "chemistry"]` 与 `discipline_roles` 说明即可。
2. **严格遵守关联边契约**：`edges` 中的 `source` 和 `target` 均须指向主学科不同且已存在的节点 ID，避免同科重复边、自环或悬空边；目前已上线 `physics-chemistry-links.json`（29 条物理—化学桥接边），运行 `python3 scripts/build_site.py && python3 scripts/validate.py` 会自动验证并纳入全局连通与路径追溯计算。
