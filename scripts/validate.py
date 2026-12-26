#!/usr/bin/env python3
"""Zero-dependency quality, connectivity, privacy, and artifact gate for Science History Workbench."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
from collections import Counter, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_DIR = ROOT / "schema"
DATA_DIR = ROOT / "data"
PROTOTYPE_DIR = ROOT / "prototype"
SITE_DIR = ROOT / "site"

FORBIDDEN_RESIDUALS = [
    "formula-graph",
    "finlex",
    "tongjian",
    "thegreatplan",
]

ABS_PATH_PATTERNS = [
    re.compile(r"/Users/[A-Za-z0-9_.-]+"),
    re.compile(r"C:\\\\?Users\\\\?[A-Za-z0-9_.-]+"),
]

BAD_RHETORIC_RE = re.compile(r"不是[^。；\n]{0,20}而是")


def load_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def has_pua(text: str) -> bool:
    return any("\ue000" <= ch <= "\uf8ff" for ch in text)


def validate() -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    taxonomy = load_json(SCHEMA_DIR / "taxonomy.v1.json")
    _schema = load_json(SCHEMA_DIR / "science-history.v2.schema.json")

    valid_eras = {e["id"] for e in taxonomy["eras"]}
    era_bounds = {e["id"]: (e["start_year"], e["end_year"]) for e in taxonomy["eras"]}
    valid_disciplines = {d["id"] for d in taxonomy.get("disciplines", [])}
    valid_kinds = {k["id"] for k in taxonomy["node_kinds"]}
    valid_impacts = {d["id"] for d in taxonomy["impact_domains"]}
    core_impacts = {d["id"] for d in taxonomy["impact_domains"] if d.get("core_coverage", True)}
    valid_regions = {r["id"] for r in taxonomy["regions"]}
    valid_branches = {b["id"] for b in taxonomy["branches"]}
    valid_relations = {r["id"] for r in taxonomy["relation_types"]}

    data_files = sorted(
        p
        for p in DATA_DIR.rglob("*.json")
        if "i18n" not in p.relative_to(DATA_DIR).parts and p.name != "supplements.json"
    )
    if not data_files:
        errors.append("data/ 目录下没有任何数据包")
        return errors, warnings

    node_map: dict[str, dict] = {}
    edge_map: dict[str, dict] = {}
    edge_pack_meta: dict[str, tuple[str, str]] = {}
    edge_pairs: dict[tuple[str, str], list[str]] = {}
    citation_registry: dict[str, tuple[str, str]] = {}
    adj: dict[str, set[str]] = {}
    kind_counter: Counter[str] = Counter()
    impact_counter: Counter[str] = Counter()
    active_eras: set[str] = set()

    for df in data_files:
        pack = load_json(df)
        pack_kind = pack.get("pack_kind", "discipline_era")
        pack_disc = pack.get("discipline") or (df.parent.name if df.parent != DATA_DIR else "physics")

        if pack_kind != "cross_links":
            if valid_disciplines and pack_disc not in valid_disciplines:
                errors.append(f"{df.relative_to(ROOT)}: 非法 discipline '{pack_disc}'")
            pack_era = pack.get("era_id")
            if pack_era not in valid_eras:
                errors.append(f"{df.relative_to(ROOT)}: 非法 era_id '{pack_era}'")
            else:
                active_eras.add(pack_era)
        else:
            pack_era = None

        for n in pack.get("nodes", []):
            nid = n.get("id", "")
            if not re.match(r"^[a-z0-9-]+$", nid):
                errors.append(f"{df.name}: 非法节点 ID '{nid}'")
            if nid in node_map:
                errors.append(f"重复节点 ID: '{nid}'")
            node_map[nid] = n
            adj.setdefault(nid, set())

            node_disc = n.get("primary_discipline") or pack_disc
            if valid_disciplines and node_disc not in valid_disciplines:
                errors.append(f"节点 {nid}: 非法 primary_discipline '{node_disc}'")
            for extra_d in n.get("disciplines", []):
                if valid_disciplines and extra_d not in valid_disciplines:
                    errors.append(f"节点 {nid}: 非法 disciplines 条目 '{extra_d}'")

            if pack_era and n.get("era_id") != pack_era:
                errors.append(f"节点 {nid}: era_id '{n.get('era_id')}' 与分册 '{pack_era}' 不一致")
            if isinstance(n.get("year"), int) and n.get("era_id") in era_bounds:
                lo, hi = era_bounds[n["era_id"]]
                if not (lo <= n["year"] <= hi):
                    errors.append(f"节点 {nid}: year ({n['year']}) 超出 {n['era_id']} 范围 [{lo}, {hi}]")
            if n.get("node_kind") not in valid_kinds:
                errors.append(f"节点 {nid}: 非法 node_kind '{n.get('node_kind')}'")
            else:
                kind_counter[n["node_kind"]] += 1

            if n.get("region") not in valid_regions:
                errors.append(f"节点 {nid}: 非法 region '{n.get('region')}'")

            branches = n.get("branches", [])
            if not branches:
                errors.append(f"节点 {nid}: branches 不能为空")
            for b in branches:
                if b not in valid_branches:
                    errors.append(f"节点 {nid}: 非法 branch '{b}'")

            impacts = n.get("impact_domains", [])
            if n.get("node_kind") == "impact" and not impacts:
                errors.append(f"跨领域影响节点 {nid}: impact_domains 不能为空")
            for dom in impacts:
                if dom not in valid_impacts:
                    errors.append(f"节点 {nid}: 非法 impact_domain '{dom}'")
                else:
                    impact_counter[dom] += 1

            year = n.get("year")
            end_year = n.get("end_year")
            if not isinstance(year, int):
                errors.append(f"节点 {nid}: year 必须为整数")
            if end_year is not None and isinstance(year, int) and end_year < year:
                errors.append(f"节点 {nid}: end_year ({end_year}) 小于 year ({year})")

            pop = n.get("popular_layer", {})
            for field in ("background", "core_insight", "evolution_chain", "external_impact"):
                val = pop.get(field, "")
                if not isinstance(val, str) or len(val.strip()) < 15:
                    errors.append(f"节点 {nid}: popular_layer.{field} 过短或缺失")

            sch = n.get("scholarly_layer", {})
            if sch.get("confidence") not in {"A", "B", "C"}:
                errors.append(f"节点 {nid}: 非法 confidence '{sch.get('confidence')}'")
            sources = sch.get("sources") or []
            if not sources:
                errors.append(f"节点 {nid}: scholarly_layer.sources 不能为空")
            else:
                if sch.get("confidence") == "A" and not any(s.get("level") == "A" for s in sources):
                    errors.append(f"节点 {nid}: confidence='A' 但缺少 level='A' 一手文献出处")
                for s in sources:
                    sid = s.get("id", "")
                    cit = s.get("citation", "")
                    lvl = s.get("level", "")
                    if sid:
                        sig = (cit, lvl)
                        if sid in citation_registry and citation_registry[sid] != sig:
                            errors.append(f"参考文献 ID 冲突 '{sid}': 存在不一致文献内容或级别")
                        else:
                            citation_registry[sid] = sig

            media_items = n.get("media", [])
            if n.get("node_kind") in {"scientist", "breakthrough", "concept"} and not media_items:
                errors.append(f"主干节点 {nid} ({n.get('node_kind')}): 缺少代表性图文 media")
            for idx, m in enumerate(media_items):
                msrc = m.get("src", "")
                if msrc.startswith("http://") or msrc.startswith("https://"):
                    errors.append(f"节点 {nid} media[{idx}]: 禁止使用远程外链 '{msrc}'")
                else:
                    proto_asset = PROTOTYPE_DIR / msrc
                    site_asset = SITE_DIR / msrc
                    if not proto_asset.exists() or proto_asset.stat().st_size == 0:
                        errors.append(f"节点 {nid} media[{idx}]: prototype 资产缺失或为空 '{msrc}'")
                    if not site_asset.exists() or site_asset.stat().st_size == 0:
                        errors.append(f"节点 {nid} media[{idx}]: site 构建资产缺失或为空 '{msrc}'")

            serialized = json.dumps(n, ensure_ascii=False)
            if has_pua(serialized):
                errors.append(f"节点 {nid}: 检测到私用区乱码 (PUA)")
            if BAD_RHETORIC_RE.search(serialized):
                errors.append(f"节点 {nid}: 检测到禁用修辞 '不是…而是…'")
            if re.search(r"（[^）]*（", serialized) or re.search(r"）[（(]", serialized):
                errors.append(f"节点 {nid}: 检测到括号嵌套或双括号残留")

        for e in pack.get("edges", []):
            eid = e.get("id", "")
            if eid in edge_map:
                errors.append(f"重复边 ID: '{eid}'")
            edge_map[eid] = e
            edge_pack_meta[eid] = (pack_kind, pack_disc)

            src = e.get("source")
            tgt = e.get("target")
            if src and tgt:
                edge_pairs.setdefault((src, tgt), []).append(eid)
            if e.get("relation_type") not in valid_relations:
                errors.append(f"边 {eid}: 非法 relation_type '{e.get('relation_type')}'")
            if src == tgt:
                errors.append(f"边 {eid}: 存在自环 '{src}'")
            if not e.get("note") or len(e["note"].strip()) < 5:
                errors.append(f"边 {eid}: note 过短或缺失")

            serialized_edge = json.dumps(e, ensure_ascii=False)
            if BAD_RHETORIC_RE.search(serialized_edge):
                errors.append(f"边 {eid}: 检测到禁用修辞 '不是…而是…'")
            if re.search(r"（[^）]*（", serialized_edge) or re.search(r"）[（(]", serialized_edge):
                errors.append(f"边 {eid}: 检测到括号嵌套或双括号残留")

    missing_eras = valid_eras - active_eras
    if missing_eras:
        errors.append(f"尚有未覆盖时代分册: {sorted(missing_eras)}")

    # Check dangling edges, duplicate edge pairs, pack discipline bounds & connectivity
    for pair, eids in edge_pairs.items():
        if len(eids) > 1:
            errors.append(f"存在重复有向边 {pair[0]} -> {pair[1]}: {eids}")

    for eid, e in edge_map.items():
        src, tgt = e["source"], e["target"]
        if src not in node_map:
            errors.append(f"边 {eid}: 悬空起点 '{src}'")
            continue
        if tgt not in node_map:
            errors.append(f"边 {eid}: 悬空终点 '{tgt}'")
            continue
        src_disc = node_map[src].get("primary_discipline") or "physics"
        tgt_disc = node_map[tgt].get("primary_discipline") or "physics"
        pk_kind, pk_disc = edge_pack_meta.get(eid, ("discipline_era", "physics"))
        if pk_kind == "cross_links":
            if src_disc == tgt_disc:
                errors.append(f"跨学科关联边 {eid}: 起终点主学科相同 '{src_disc}'")
        else:
            if src_disc != pk_disc or tgt_disc != pk_disc:
                errors.append(
                    f"学科分册边 {eid} ({pk_disc}): 存在跨学科端点 {src}({src_disc}) -> {tgt}({tgt_disc})"
                )
        adj[src].add(tgt)
        adj[tgt].add(src)

    isolated = [nid for nid, nbrs in adj.items() if not nbrs]
    if isolated:
        errors.append(f"存在孤立节点: {isolated}")

    if node_map:
        visited: set[str] = set()
        components = 0
        for nid in node_map:
            if nid in visited:
                continue
            components += 1
            q = deque([nid])
            visited.add(nid)
            while q:
                cur = q.popleft()
                for nxt in adj[cur]:
                    if nxt not in visited:
                        visited.add(nxt)
                        q.append(nxt)
        if components != 1:
            errors.append(f"图谱非单连通: 存在 {components} 个连通分量")

    # Coverage checks
    missing_kinds = valid_kinds - set(kind_counter.keys())
    if missing_kinds:
        errors.append(f"未覆盖实体类型: {sorted(missing_kinds)}")
    missing_impacts = core_impacts - set(impact_counter.keys())
    if missing_impacts:
        errors.append(f"未覆盖核心影响域: {sorted(missing_impacts)}")

    # Primary source supplements validation (data/supplements.json)
    supp_path = DATA_DIR / "supplements.json"
    if not supp_path.exists():
        errors.append("缺少配套文献层数据文件: data/supplements.json")
    else:
        supp_data = load_json(supp_path)
        supp_items = supp_data.get("items", [])
        if not supp_items:
            errors.append("data/supplements.json 中 items 不能为空")
        seen_supp_ids: set[str] = set()
        valid_supp_kinds = {"primary_excerpt", "nobel_citation", "lab_diagram"}
        for it in supp_items:
            sid = it.get("id", "")
            if not sid or sid in seen_supp_ids:
                errors.append(f"supplements.json: 非法或重复条目 ID '{sid}'")
            seen_supp_ids.add(sid)
            if it.get("node_id") not in node_map:
                errors.append(f"supplements.json 条目 {sid}: 绑定了不存在的 node_id '{it.get('node_id')}'")
            if it.get("kind") not in valid_supp_kinds:
                errors.append(f"supplements.json 条目 {sid}: 非法 kind '{it.get('kind')}'")
            for req_f in ("title", "title_en", "source_work", "source_work_en", "excerpt_zh", "excerpt_en", "reading_note_zh", "reading_note_en"):
                if not isinstance(it.get(req_f), str) or len(it.get(req_f, "").strip()) < 6:
                    errors.append(f"supplements.json 条目 {sid}: 字段 {req_f} 过短或缺失")
            dsrc = it.get("diagram_src")
            if dsrc:
                if dsrc.startswith("http://") or dsrc.startswith("https://"):
                    errors.append(f"supplements.json 条目 {sid}: 禁止远程图解外链 '{dsrc}'")
                else:
                    if not (PROTOTYPE_DIR / dsrc).exists() or (PROTOTYPE_DIR / dsrc).stat().st_size == 0:
                        errors.append(f"supplements.json 条目 {sid}: prototype 图解资产缺失 '{dsrc}'")
                    if not (SITE_DIR / dsrc).exists() or (SITE_DIR / dsrc).stat().st_size == 0:
                        errors.append(f"supplements.json 条目 {sid}: site 图解资产缺失 '{dsrc}'")
            s_txt = json.dumps(it, ensure_ascii=False)
            if has_pua(s_txt):
                errors.append(f"supplements.json 条目 {sid}: 检测到私用区乱码 (PUA)")
            if BAD_RHETORIC_RE.search(s_txt):
                errors.append(f"supplements.json 条目 {sid}: 检测到禁用修辞 '不是…而是…'")
            if re.search(r"（[^）]*（", s_txt) or re.search(r"）[（(]", s_txt):
                errors.append(f"supplements.json 条目 {sid}: 检测到括号嵌套或双括号残留")

    # Artifact checks
    required_site_files = [
        SITE_DIR / "index.html",
        SITE_DIR / ".nojekyll",
        SITE_DIR / "manifest.webmanifest",
        SITE_DIR / "sw.js",
        SITE_DIR / "icon.svg",
        SITE_DIR / "data" / "index.js",
        SITE_DIR / "data" / "supplements.js",
        SITE_DIR / "assets" / "app.css",
        SITE_DIR / "assets" / "i18n-ui.js",
        SITE_DIR / "assets" / "timeline.js",
        SITE_DIR / "assets" / "graph.js",
        SITE_DIR / "assets" / "cosmos.js",
        SITE_DIR / "assets" / "analytics.js",
        SITE_DIR / "assets" / "workbench.js",
        SITE_DIR / "assets" / "search-idx.js",
        SITE_DIR / "assets" / "supplements.js",
    ] + [SITE_DIR / "data" / "idx" / f"idx_{h:x}.js" for h in range(16)]
    for rf in required_site_files:
        if not rf.exists():
            errors.append(f"缺少构建产物: {rf.relative_to(ROOT)}")

    sw_site = SITE_DIR / "sw.js"
    if sw_site.exists():
        sw_text = sw_site.read_text(encoding="utf-8")
        if "PHYHIST_SW_CACHE_NAME" in sw_text or "PHYHIST_SW_CORE_ASSETS" in sw_text:
            errors.append("site/sw.js 未替换缓存注入占位符")

    # Budget gates
    site_html = SITE_DIR / "index.html"
    if site_html.exists() and site_html.stat().st_size > 120 * 1024:
        errors.append(f"site/index.html 超过 120 KB 预算 ({site_html.stat().st_size} bytes)")

    site_css = SITE_DIR / "assets" / "app.css"
    if site_css.exists() and site_css.stat().st_size > 80 * 1024:
        errors.append(f"site/assets/app.css 超过 80 KB 预算 ({site_css.stat().st_size} bytes)")

    index_js = SITE_DIR / "data" / "index.js"
    if index_js.exists() and index_js.stat().st_size >= 1.5 * 1024 * 1024:
        warnings.append(f"index.js 体积较大 ({index_js.stat().st_size} bytes)")

    for shard in list((SITE_DIR / "data" / "docs").glob("*.js")) + list((SITE_DIR / "data" / "idx").glob("*.js")):
        if shard.stat().st_size > 2048 * 1024:
            errors.append(f"分片体积超过 2048 KB: {shard.name}")

    if site_html.exists():
        html_text = site_html.read_text(encoding="utf-8")
        if "<!-- PHYHIST_ERA_SCRIPTS -->" in html_text:
            errors.append("site/index.html 未替换脚本注入占位符")
        if "fetch(" in html_text:
            # Ensure fetch is only in comments or never used for local JSON loading
            for line in html_text.splitlines():
                if "fetch(" in line and not line.strip().startswith("//"):
                    warnings.append("template/index.html 存在 fetch( 调用，需确认不影响 file:// 离线运行")

    for mod_js in sorted((SITE_DIR / "assets").glob("*.js")):
        mod_text = mod_js.read_text(encoding="utf-8", errors="ignore")
        for line in mod_text.splitlines():
            if "fetch(" in line and not line.strip().startswith("//"):
                warnings.append(f"{mod_js.relative_to(ROOT)} 存在 fetch( 调用，需确认不影响 file:// 离线运行")

    # Privacy & residual scan across public source and site dirs
    scan_targets = (
        list(SCHEMA_DIR.glob("*"))
        + list(DATA_DIR.rglob("*.json"))
        + list((ROOT / ".github" / "workflows").glob("*.yml"))
        + [
            PROTOTYPE_DIR / "template.html",
            PROTOTYPE_DIR / "app.css",
            PROTOTYPE_DIR / "i18n-ui.js",
            PROTOTYPE_DIR / "timeline.js",
            PROTOTYPE_DIR / "graph.js",
            PROTOTYPE_DIR / "cosmos.js",
            PROTOTYPE_DIR / "analytics.js",
            PROTOTYPE_DIR / "workbench.js",
            PROTOTYPE_DIR / "search-idx.js",
            PROTOTYPE_DIR / "supplements.js",
            ROOT / "README.md",
        ]
        + list((PROTOTYPE_DIR / "pwa").glob("*"))
        + list(SITE_DIR.rglob("*"))
    )
    for target in scan_targets:
        if not target.is_file():
            continue
        if target.suffix in {".png", ".jpg", ".jpeg", ".webp", ".ico"}:
            continue
        text = target.read_text(encoding="utf-8", errors="ignore")
        rel = target.relative_to(ROOT)
        for pat in ABS_PATH_PATTERNS:
            if pat.search(text):
                errors.append(f"隐私路径泄漏 ({pat.pattern}): {rel}")
        lowered = text.lower()
        for word in FORBIDDEN_RESIDUALS:
            if word in lowered:
                errors.append(f"旧项目残留关键词 '{word}': {rel}")
        if BAD_RHETORIC_RE.search(text) and target.suffix in {".html", ".md", ".json", ".js", ".css"}:
            errors.append(f"受控语言禁用修辞 '不是…而是…': {rel}")

    # Gitignore & tracking isolation check
    gitignore_path = ROOT / ".gitignore"
    if not gitignore_path.exists():
        errors.append("缺少 .gitignore")
    else:
        gi = gitignore_path.read_text(encoding="utf-8")
        for req_ignore in ("AI_HANDOFF.md", "project-docs/"):
            if req_ignore not in gi:
                errors.append(f".gitignore 未排除 '{req_ignore}'")

    if (ROOT / ".git").exists():
        proc = subprocess.run(
            ["git", "-C", str(ROOT), "ls-files"],
            capture_output=True,
            text=True,
            check=False,
        )
        tracked = proc.stdout.splitlines()
        for t in tracked:
            if t == "AI_HANDOFF.md" or t.startswith("project-docs/"):
                errors.append(f"本地交接文档被 Git 跟踪: {t}")

    # Optional Node syntax check
    node_bin = shutil.which("node")
    if node_bin and site_html.exists():
        js_files = [SITE_DIR / "sw.js", SITE_DIR / "data" / "index.js", SITE_DIR / "data" / "supplements.js"]
        js_files += sorted((SITE_DIR / "assets").glob("*.js"))
        js_files += sorted((SITE_DIR / "data" / "docs").glob("*.js"))
        js_files += sorted((SITE_DIR / "data" / "idx").glob("*.js"))
        for jf in js_files:
            if jf.exists():
                res = subprocess.run([node_bin, "--check", str(jf)], capture_output=True, text=True)
                if res.returncode != 0:
                    errors.append(f"JS 语法错误 ({jf.relative_to(ROOT)}): {res.stderr.strip()}")

        # Extract inline <script> blocks from site/index.html
        html_text = site_html.read_text(encoding="utf-8")
        scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html_text, re.DOTALL)
        for idx, code in enumerate(scripts, start=1):
            with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=True) as tmp:
                tmp.write(code)
                tmp.flush()
                res = subprocess.run([node_bin, "--check", tmp.name], capture_output=True, text=True)
                if res.returncode != 0:
                    errors.append(f"site/index.html 内联脚本 #{idx} 语法错误: {res.stderr.strip()}")

    # UI 去 AI 味与视觉规范静态门禁 (ui_anti_slop)
    anti_slop_errors: list[str] = []
    for req_asset in ("assets/bg-light.webp", "assets/bg-dark.webp", "assets/brand-mark.png"):
        ap = SITE_DIR / req_asset
        if not ap.exists() or ap.stat().st_size == 0:
            anti_slop_errors.append(f"[ui_anti_slop] 缺少视觉资产 site/{req_asset}")
    app_css_p = SITE_DIR / "assets" / "app.css"
    css_txt = app_css_p.read_text(encoding="utf-8") if app_css_p.exists() else ""
    html_txt_full = site_html.read_text(encoding="utf-8") if site_html.exists() else ""
    for req_tok in ("body::before", "bg-light.webp", "bg-dark.webp", "@media print", "--fs-", "nth-child(even)"):
        if req_tok not in css_txt:
            anti_slop_errors.append(f"[ui_anti_slop] site/assets/app.css 缺少规范项 {req_tok}")
    css_no_root = re.sub(r":root\s*\{[^}]*\}", "", css_txt, flags=re.S)
    raw_px_fs = re.findall(r"font-size\s*:\s*[0-9.]+px", css_no_root)
    if raw_px_fs:
        anti_slop_errors.append(f"[ui_anti_slop] app.css 在 :root 外仍有 {len(raw_px_fs)} 处原始 px 字号")
    thick_bl = re.findall(r"border-left(?:-width)?\s*:[^;\n]*(?:^|[^0-9.])(?:[3-9]|\d{2,})px", css_txt)
    if thick_bl:
        anti_slop_errors.append(f"[ui_anti_slop] app.css 存在 {len(thick_bl)} 处 >=3px 左侧粗色条")
    if "animate-pulse" in css_txt or "animate-pulse" in html_txt_full:
        anti_slop_errors.append("[ui_anti_slop] 检测到禁用动画 animate-pulse")
    static_html = re.sub(r"<script\b[^>]*>.*?</script>", "", html_txt_full, flags=re.S | re.I)
    static_html = re.sub(r"<style\b[^>]*>.*?</style>", "", static_html, flags=re.S | re.I)
    static_emojis = re.findall(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]", static_html)
    if static_emojis:
        anti_slop_errors.append(f"[ui_anti_slop] 静态 HTML 残留 {len(static_emojis)} 处装饰性 emoji")
    banned_cdns = re.findall(r"https?://(?:cdn\.|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)[^\"'\s>]+", html_txt_full)
    if banned_cdns:
        anti_slop_errors.append(f"[ui_anti_slop] 检测到禁用外链 CDN {banned_cdns[:2]}")
    if "brand-mark.png" not in html_txt_full:
        anti_slop_errors.append("[ui_anti_slop] index.html 未引用 brand-mark.png")
    ui_anti_slop_status = "PASS" if not anti_slop_errors else "FAIL"
    errors.extend(anti_slop_errors)

    print(f"视觉门禁: ui_anti_slop = {ui_anti_slop_status}")
    print(
        f"校验统计: 节点 {len(node_map)}, 边 {len(edge_map)}, "
        f"实体分布 {dict(kind_counter)}, 影响域覆盖 {len(impact_counter)}/{len(valid_impacts)}"
    )
    print(f"errors: {len(errors)}, warnings: {len(warnings)}")
    for w in warnings:
        print(f"  [WARN] {w}")
    for e in errors:
        print(f"  [ERR]  {e}")
    return errors, warnings


if __name__ == "__main__":
    errs, warns = validate()
    raise SystemExit(1 if errs or warns else 0)
