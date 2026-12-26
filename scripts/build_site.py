#!/usr/bin/env python3
"""Zero-dependency static site builder for Science History Workbench."""

from __future__ import annotations

import base64
import hashlib
import json
import re
import shutil
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_DIR = ROOT / "schema"
DATA_DIR = ROOT / "data"
PROTOTYPE_DIR = ROOT / "prototype"
SITE_DIR = ROOT / "site"

ASCII_TERM_RE = re.compile(r"[a-z0-9]{2,}")
CJK_RUN_RE = re.compile(r"[\u4e00-\u9fff]+")


def load_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def era_slug(era_id: str) -> str:
    return era_id.replace("-", "_")


def fnv1a_bucket(term: str) -> str:
    h = 0x811C9DC5
    for b in term.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h & 0x0F, "x")


def encode_vlq_postings(doc_ids: list[int]) -> str:
    buf = bytearray()
    prev = 0
    for did in doc_ids:
        delta = did - prev
        prev = did
        while True:
            byte = delta & 0x7F
            delta >>= 7
            if delta:
                buf.append(byte | 0x80)
            else:
                buf.append(byte)
                break
    return base64.b64encode(bytes(buf)).decode("ascii")


def extract_index_terms(text: str, include_cjk_unigrams: bool = False) -> set[str]:
    low = text.lower()
    terms: set[str] = set(ASCII_TERM_RE.findall(low))
    for run in CJK_RUN_RE.findall(low):
        if len(run) == 1:
            terms.add(run)
        else:
            for i in range(len(run) - 1):
                terms.add(run[i : i + 2])
            if include_cjk_unigrams:
                for ch in run:
                    terms.add(ch)
    return terms


def build() -> dict:
    taxonomy = load_json(SCHEMA_DIR / "taxonomy.v1.json")
    data_files = sorted(
        p
        for p in DATA_DIR.rglob("*.json")
        if "i18n" not in p.relative_to(DATA_DIR).parts and p.name != "supplements.json"
    )
    if not data_files:
        raise RuntimeError("data/ 目录下未找到任何数据包 JSON 文件")

    all_nodes_meta: list[dict] = []
    all_edges: list[dict] = []
    docs_by_shard: dict[tuple[str, str], dict[str, dict]] = {}
    zh_corpus_by_id: dict[str, tuple[str, str]] = {}
    degree_counter: Counter[str] = Counter()

    raw_nodes: list[tuple[str, dict]] = []
    active_era_set: set[str] = set()
    primary_disc_counts: Counter[str] = Counter()

    for data_file in data_files:
        pack = load_json(data_file)
        pack_kind = pack.get("pack_kind", "discipline_era")
        pack_disc = pack.get("discipline") or (data_file.parent.name if data_file.parent != DATA_DIR else "physics")

        for edge in pack.get("edges", []):
            all_edges.append(edge)
            degree_counter[edge["source"]] += 1
            degree_counter[edge["target"]] += 1

        if pack_kind == "cross_links":
            continue

        for node in pack.get("nodes", []):
            primary_disc = node.get("primary_discipline") or pack_disc
            era_id = node["era_id"]
            active_era_set.add(era_id)
            primary_disc_counts[primary_disc] += 1
            shard_key = (primary_disc, era_id)
            docs_by_shard.setdefault(shard_key, {})

            raw_nodes.append((primary_disc, node))
            nid = node["id"]
            popular = node["popular_layer"]
            scholarly = node["scholarly_layer"]

            media_list = node.get("media", [])
            docs_by_shard[shard_key][nid] = {
                "popular_layer": popular,
                "scholarly_layer": scholarly,
                "media": media_list,
                "discipline_roles": node.get("discipline_roles") or {},
            }

            short_parts = [
                node["title"],
                node["english_title"],
                " ".join(node.get("tags", [])),
                " ".join(node.get("keywords", [])),
            ]
            body_parts = [
                node["year_display"],
                node["summary"],
                popular["background"],
                popular["core_insight"],
                popular["evolution_chain"],
                popular["external_impact"],
                " ".join((node.get("discipline_roles") or {}).values()),
                " ".join(c["topic"] + " " + c["takeaway"] for c in scholarly.get("controversies", [])),
            ]
            zh_corpus_by_id[nid] = (
                " ".join(p for p in short_parts if p),
                "\n".join(p for p in body_parts if p),
            )

    for primary_disc, node in raw_nodes:
        nid = node["id"]
        scholarly = node["scholarly_layer"]
        media_list = node.get("media", [])
        thumb = None
        if media_list:
            m0 = media_list[0]
            thumb = {"src": m0["src"], "type": m0["type"], "aspect": m0["aspect"]}
        disc_list = list(dict.fromkeys([primary_disc, *(node.get("disciplines") or [])]))
        deg = degree_counter[nid]
        score = (
            deg * 3.0
            + (len(disc_list) - 1) * 2.5
            + (1.5 if node["node_kind"] == "concept" else 0.0)
            + (1.0 if len(node["impact_domains"]) >= 3 else 0.0)
            + (0.8 if scholarly["confidence"] == "A" else 0.0)
        )
        all_nodes_meta.append(
            {
                "id": nid,
                "title": node["title"],
                "english_title": node["english_title"],
                "node_kind": node["node_kind"],
                "era_id": node["era_id"],
                "primary_discipline": primary_disc,
                "disciplines": disc_list,
                "discipline_roles": node.get("discipline_roles") or {},
                "year": node["year"],
                "end_year": node.get("end_year"),
                "year_display": node["year_display"],
                "region": node["region"],
                "branches": node["branches"],
                "impact_domains": node["impact_domains"],
                "summary": node["summary"],
                "tags": node["tags"],
                "keywords": node.get("keywords", []),
                "confidence": scholarly["confidence"],
                "controversy_count": len(scholarly.get("controversies", [])),
                "source_count": len(scholarly.get("sources", [])),
                "degree": deg,
                "thumb": thumb,
                "media_count": len(media_list),
                "_manual_tier": node.get("importance_tier"),
                "_score": score,
            }
        )

    primary_kind_ids = {k["id"] for k in taxonomy.get("node_kinds", []) if k.get("tier") == "primary"}
    buckets: dict[tuple[str, str], list[dict]] = {}
    for meta in all_nodes_meta:
        buckets.setdefault((meta["primary_discipline"], meta["era_id"]), []).append(meta)

    for bucket in buckets.values():
        prim = [m for m in bucket if m["node_kind"] in primary_kind_ids]
        supp = [m for m in bucket if m["node_kind"] not in primary_kind_ids]
        prim.sort(key=lambda m: (-m["_score"], -m["degree"], m["year"], m["id"]))
        supp.sort(key=lambda m: (-m["_score"], -m["degree"], m["year"], m["id"]))

        if prim:
            k1 = min(len(prim), min(5, max(3, round(len(prim) * 0.28))))
            l1_ids: set[str] = set()
            for req_kind in ("scientist", "breakthrough"):
                first_kind = next((m for m in prim if m["node_kind"] == req_kind), None)
                if first_kind and len(l1_ids) < k1:
                    l1_ids.add(first_kind["id"])
            for m in prim:
                if len(l1_ids) >= k1:
                    break
                l1_ids.add(m["id"])

            k2 = min(len(prim), max(len(l1_ids) + 1, round(len(prim) * 0.65)))
            l2_ids = set(l1_ids)
            for m in prim:
                if len(l2_ids) >= k2:
                    break
                l2_ids.add(m["id"])

            for m in prim:
                if m["id"] in l1_ids:
                    tier = 1
                elif m["id"] in l2_ids:
                    tier = 2
                else:
                    tier = 3
                manual = m.pop("_manual_tier", None)
                m.pop("_score", None)
                m["importance_tier"] = manual if manual in (1, 2, 3) else tier

        for idx, m in enumerate(supp):
            manual = m.pop("_manual_tier", None)
            m.pop("_score", None)
            m["importance_tier"] = manual if manual in (1, 2, 3) else (2 if idx == 0 else 3)

    all_nodes_meta.sort(key=lambda n: (n["year"], n["node_kind"], n["id"]))
    active_eras = sorted(active_era_set)
    active_disciplines = sorted(primary_disc_counts.keys())

    # Update discipline status dynamically from active primary nodes
    for disc in taxonomy.get("disciplines", []):
        did = disc["id"]
        if did in active_disciplines:
            disc["status"] = "active"
        disc["primary_count"] = primary_disc_counts[did]
        disc["node_count"] = sum(1 for n in all_nodes_meta if did in n["disciplines"])

    # Update era status dynamically if data exists
    for era in taxonomy["eras"]:
        if era["id"] in active_eras:
            era["status"] = "active"
            era["node_count"] = sum(1 for n in all_nodes_meta if n["era_id"] == era["id"])
        else:
            era["node_count"] = 0

    kind_counts = Counter(n["node_kind"] for n in all_nodes_meta)
    tier_counts = Counter(str(n["importance_tier"]) for n in all_nodes_meta)
    impact_counts: Counter[str] = Counter()
    for n in all_nodes_meta:
        for dom in n["impact_domains"]:
            impact_counts[dom] += 1

    # Prepare site directories
    docs_dir = SITE_DIR / "data" / "docs"
    idx_dir = SITE_DIR / "data" / "idx"
    if SITE_DIR.exists():
        shutil.rmtree(SITE_DIR)
    docs_dir.mkdir(parents=True, exist_ok=True)
    idx_dir.mkdir(parents=True, exist_ok=True)

    index_payload = {
        "version": taxonomy["version"],
        "title": taxonomy.get("platform_title") or taxonomy["title"],
        "active_disciplines": active_disciplines,
        "active_eras": active_eras,
        "taxonomy": taxonomy,
        "stats": {
            "node_count": len(all_nodes_meta),
            "edge_count": len(all_edges),
            "kind_counts": dict(kind_counts),
            "tier_counts": dict(tier_counts),
            "impact_counts": dict(impact_counts),
            "discipline_counts": dict(primary_disc_counts),
        },
        "nodes": all_nodes_meta,
        "edges": all_edges,
    }

    index_text = (
        "window.SCIHIST_INDEX = "
        + json.dumps(index_payload, ensure_ascii=False, separators=(",", ":"))
        + ";\nwindow.PHYHIST_INDEX = window.SCIHIST_INDEX;\n"
    )
    (SITE_DIR / "data" / "index.js").write_text(index_text, encoding="utf-8")

    era_script_tags: list[str] = []
    shard_rel_paths: list[str] = []
    for disc_id, era_id in sorted(docs_by_shard.keys()):
        slug = era_slug(f"{disc_id}_{era_id}")
        doc_rel = f"data/docs/docs_{slug}.js"
        shard_rel_paths.append(doc_rel)

        (SITE_DIR / doc_rel).write_text(
            f'window.PHYHIST_REGISTER_DOCS({json.dumps(era_id)}, '
            + json.dumps(docs_by_shard[(disc_id, era_id)], ensure_ascii=False, separators=(",", ":"))
            + ");\n",
            encoding="utf-8",
        )
        era_script_tags.append(f'  <script src="{doc_rel}"></script>')

    # Compile multi-language overlay packs from data/i18n/<lang>/
    i18n_root = DATA_DIR / "i18n"
    en_corpus_by_id: dict[str, str] = {}
    if i18n_root.exists():
        i18n_out_dir = SITE_DIR / "data" / "i18n"
        i18n_out_dir.mkdir(parents=True, exist_ok=True)
        for lang_dir in sorted(p for p in i18n_root.iterdir() if p.is_dir()):
            lang = lang_dir.name
            tax_overlay = {}
            nodes_meta_ov: dict[str, dict] = {}
            nodes_docs_ov: dict[str, dict] = {}
            edges_ov: dict[str, dict] = {}
            for jf in sorted(lang_dir.glob("*.json")):
                payload = load_json(jf)
                if jf.name == "taxonomy.json":
                    tax_overlay = payload
                    continue
                for nid, nd in (payload.get("nodes") or {}).items():
                    nodes_meta_ov[nid] = {
                        "title": nd.get("title", ""),
                        "year_display": nd.get("year_display", ""),
                        "summary": nd.get("summary", ""),
                        "discipline_roles": nd.get("discipline_roles") or {},
                    }
                    nodes_docs_ov[nid] = {
                        "popular_layer": nd.get("popular_layer") or {},
                        "confidence_note": nd.get("confidence_note", ""),
                        "controversies": nd.get("controversies") or [],
                        "media_captions": nd.get("media_captions") or [],
                        "media_credits": nd.get("media_credits") or [],
                    }
                    if lang == "en":
                        epop = nd.get("popular_layer") or {}
                        en_parts = [
                            nd.get("title", ""),
                            nd.get("summary", ""),
                            epop.get("background", ""),
                            epop.get("core_insight", ""),
                            epop.get("evolution_chain", ""),
                            epop.get("external_impact", ""),
                            " ".join((nd.get("discipline_roles") or {}).values()),
                        ]
                        en_corpus_by_id[nid] = " ".join(p for p in en_parts if p)
                for eid, ed in (payload.get("edges") or {}).items():
                    edges_ov[eid] = {
                        "label": ed.get("label", ""),
                        "note": ed.get("note", ""),
                    }

            idx_rel = f"data/i18n/{lang}_index.js"
            doc_rel = f"data/i18n/{lang}_docs.js"
            (SITE_DIR / idx_rel).write_text(
                f'window.SCIHIST_REGISTER_I18N_INDEX({json.dumps(lang)}, '
                + json.dumps(
                    {"taxonomy": tax_overlay, "nodes_meta": nodes_meta_ov, "edges": edges_ov},
                    ensure_ascii=False,
                    separators=(",", ":"),
                )
                + ");\n",
                encoding="utf-8",
            )
            (SITE_DIR / doc_rel).write_text(
                f'window.SCIHIST_REGISTER_I18N_DOCS({json.dumps(lang)}, '
                + json.dumps(nodes_docs_ov, ensure_ascii=False, separators=(",", ":"))
                + ");\n",
                encoding="utf-8",
            )
            shard_rel_paths.extend([idx_rel, doc_rel])
            era_script_tags.append(f'  <script src="{idx_rel}"></script>')
            era_script_tags.append(f'  <script src="{doc_rel}"></script>')

    # Compile independent supplements layer (data/supplements.json -> site/data/supplements.js)
    supp_corpus_by_id: dict[str, list[str]] = {}
    supp_path = DATA_DIR / "supplements.json"
    supp_payload = load_json(supp_path) if supp_path.exists() else {"version": "1.0.0", "items": []}
    for it in supp_payload.get("items", []):
        nid = it.get("node_id")
        if nid:
            supp_corpus_by_id.setdefault(nid, []).append(
                " ".join(
                    str(it.get(k, ""))
                    for k in ("title", "title_en", "source_work", "excerpt_zh", "excerpt_en", "reading_note_zh", "reading_note_en")
                )
            )
    supp_rel = "data/supplements.js"
    (SITE_DIR / supp_rel).write_text(
        "window.SCIHIST_REGISTER_SUPPLEMENTS("
        + json.dumps(supp_payload, ensure_ascii=False, separators=(",", ":"))
        + ");\n",
        encoding="utf-8",
    )
    shard_rel_paths.append(supp_rel)

    # Build bilingual 16-bucket VLQ inverted index (site/data/idx/idx_0.js .. idx_f.js)
    inverted: dict[str, list[int]] = {}
    for doc_idx, meta in enumerate(all_nodes_meta):
        nid = meta["id"]
        zh_short, zh_body = zh_corpus_by_id.get(nid, ("", ""))
        terms = extract_index_terms(zh_short, include_cjk_unigrams=True)
        terms |= extract_index_terms(zh_body, include_cjk_unigrams=False)
        en_txt = en_corpus_by_id.get(nid, "")
        if en_txt:
            terms |= extract_index_terms(en_txt, include_cjk_unigrams=False)
        for stxt in supp_corpus_by_id.get(nid, []):
            terms |= extract_index_terms(stxt, include_cjk_unigrams=False)
        for term in terms:
            inverted.setdefault(term, []).append(doc_idx)

    idx_buckets: dict[str, dict[str, str]] = {format(i, "x"): {} for i in range(16)}
    for term, postings in inverted.items():
        idx_buckets[fnv1a_bucket(term)][term] = encode_vlq_postings(postings)

    idx_term_total = 0
    for hex_id in sorted(idx_buckets.keys()):
        bmap = idx_buckets[hex_id]
        idx_term_total += len(bmap)
        idx_rel = f"data/idx/idx_{hex_id}.js"
        shard_rel_paths.append(idx_rel)
        (SITE_DIR / idx_rel).write_text(
            f'window.SCIHIST_REGISTER_IDX_BUCKET({json.dumps(hex_id)},'
            + json.dumps(bmap, ensure_ascii=False, separators=(",", ":"))
            + ");\n",
            encoding="utf-8",
        )

    # Render site/index.html from prototype/template.html
    template_path = PROTOTYPE_DIR / "template.html"
    template_html = template_path.read_text(encoding="utf-8")
    marker = "<!-- PHYHIST_ERA_SCRIPTS -->"
    if marker not in template_html:
        raise RuntimeError(f"template.html 缺少脚本注入占位符: {marker}")

    rendered_html = template_html.replace(marker, "\n".join(era_script_tags))
    (SITE_DIR / "index.html").write_text(rendered_html, encoding="utf-8")

    # Copy modular frontend assets (CSS & view engines) into site/assets/
    site_assets_dir = SITE_DIR / "assets"
    site_assets_dir.mkdir(parents=True, exist_ok=True)
    modular_files = (
        "app.css",
        "i18n-ui.js",
        "timeline.js",
        "graph.js",
        "cosmos.js",
        "analytics.js",
        "workbench.js",
        "search-idx.js",
        "supplements.js",
    )
    modular_rel_paths: list[str] = []
    modular_digest_chunks: list[str] = []
    for fname in modular_files:
        src_file = PROTOTYPE_DIR / fname
        if not src_file.exists():
            raise RuntimeError(f"缺少前端模块文件: {src_file.relative_to(ROOT)}")
        shutil.copy2(src_file, site_assets_dir / fname)
        modular_rel_paths.append(f"assets/{fname}")
        modular_digest_chunks.append(src_file.read_text(encoding="utf-8"))

    # Sync PWA assets with auto-generated SW cache name and asset list
    pwa_dir = PROTOTYPE_DIR / "pwa"
    for fname in ("manifest.webmanifest", "icon.svg"):
        shutil.copy2(pwa_dir / fname, SITE_DIR / fname)

    core_assets = (
        [
            "./",
            "./index.html",
            "./manifest.webmanifest",
            "./icon.svg",
            "./assets/bg-light.webp",
            "./assets/bg-dark.webp",
            "./assets/brand-mark.png",
            "./data/index.js",
        ]
        + [f"./{rel}" for rel in modular_rel_paths]
        + [f"./{rel}" for rel in shard_rel_paths]
    )
    digest_source = rendered_html + index_text + "".join(modular_digest_chunks) + ",".join(core_assets)
    digest = hashlib.sha256(digest_source.encode("utf-8")).hexdigest()[:8]
    sw_cache_name = f"science-history-pwa-{digest}"
    sw_src = (pwa_dir / "sw.js").read_text(encoding="utf-8")
    sw_rendered = sw_src.replace(
        '/* PHYHIST_SW_CACHE_NAME */ "science-history-pwa-dev"',
        json.dumps(sw_cache_name),
    ).replace(
        '/* PHYHIST_SW_CORE_ASSETS */ [\n  "./",\n  "./index.html",\n  "./manifest.webmanifest",\n  "./icon.svg",\n  "./data/index.js"\n]',
        json.dumps(core_assets, ensure_ascii=False, indent=2),
    )
    (SITE_DIR / "sw.js").write_text(sw_rendered, encoding="utf-8")

    assets_src = PROTOTYPE_DIR / "assets"
    if assets_src.exists():
        shutil.copytree(assets_src, site_assets_dir, dirs_exist_ok=True)
    (SITE_DIR / ".nojekyll").write_text("", encoding="utf-8")

    return {
        "nodes": len(all_nodes_meta),
        "edges": len(all_edges),
        "active_disciplines": active_disciplines,
        "active_eras": active_eras,
        "idx_terms": idx_term_total,
        "supplements": len(supp_payload.get("items", [])),
    }


if __name__ == "__main__":
    summary = build()
    print(
        f"构建完成: {summary['nodes']} 节点, {summary['edges']} 关联边, "
        f"倒排词项 {summary['idx_terms']} (16 桶 VLQ), 配套精读 {summary['supplements']} 条, "
        f"激活学科 {', '.join(summary['active_disciplines'])}, "
        f"激活时代 {', '.join(summary['active_eras'])}"
    )
