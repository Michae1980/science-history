#!/usr/bin/env python3
"""Zero-dependency static site builder for Science History Workbench."""

from __future__ import annotations

import hashlib
import json
import shutil
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_DIR = ROOT / "schema"
DATA_DIR = ROOT / "data"
PROTOTYPE_DIR = ROOT / "prototype"
SITE_DIR = ROOT / "site"


def load_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def era_slug(era_id: str) -> str:
    return era_id.replace("-", "_")


def build() -> dict:
    taxonomy = load_json(SCHEMA_DIR / "taxonomy.v1.json")
    data_files = sorted(DATA_DIR.rglob("*.json"))
    if not data_files:
        raise RuntimeError("data/ 目录下未找到任何数据包 JSON 文件")

    all_nodes_meta: list[dict] = []
    all_edges: list[dict] = []
    docs_by_shard: dict[tuple[str, str], dict[str, dict]] = {}
    ft_by_shard: dict[tuple[str, str], dict[str, str]] = {}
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
            ft_by_shard.setdefault(shard_key, {})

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

            ft_parts = [
                node["title"],
                node["english_title"],
                node["year_display"],
                node["summary"],
                popular["background"],
                popular["core_insight"],
                popular["evolution_chain"],
                popular["external_impact"],
                " ".join(node.get("tags", [])),
                " ".join(node.get("keywords", [])),
                " ".join((node.get("discipline_roles") or {}).values()),
                " ".join(c["topic"] + " " + c["takeaway"] for c in scholarly.get("controversies", [])),
            ]
            ft_by_shard[shard_key][nid] = "\n".join(part for part in ft_parts if part)

    for primary_disc, node in raw_nodes:
        nid = node["id"]
        scholarly = node["scholarly_layer"]
        media_list = node.get("media", [])
        thumb = None
        if media_list:
            m0 = media_list[0]
            thumb = {"src": m0["src"], "type": m0["type"], "aspect": m0["aspect"]}
        disc_list = list(dict.fromkeys([primary_disc, *(node.get("disciplines") or [])]))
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
                "degree": degree_counter[nid],
                "thumb": thumb,
                "media_count": len(media_list),
            }
        )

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
    impact_counts: Counter[str] = Counter()
    for n in all_nodes_meta:
        for dom in n["impact_domains"]:
            impact_counts[dom] += 1

    # Prepare site directories
    docs_dir = SITE_DIR / "data" / "docs"
    ft_dir = SITE_DIR / "data" / "ft"
    if SITE_DIR.exists():
        shutil.rmtree(SITE_DIR)
    docs_dir.mkdir(parents=True, exist_ok=True)
    ft_dir.mkdir(parents=True, exist_ok=True)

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
        ft_rel = f"data/ft/ft_{slug}.js"
        shard_rel_paths.extend([doc_rel, ft_rel])

        (SITE_DIR / doc_rel).write_text(
            f'window.PHYHIST_REGISTER_DOCS({json.dumps(era_id)}, '
            + json.dumps(docs_by_shard[(disc_id, era_id)], ensure_ascii=False, separators=(",", ":"))
            + ");\n",
            encoding="utf-8",
        )
        (SITE_DIR / ft_rel).write_text(
            f'window.PHYHIST_REGISTER_FT({json.dumps(era_id)}, '
            + json.dumps(ft_by_shard[(disc_id, era_id)], ensure_ascii=False, separators=(",", ":"))
            + ");\n",
            encoding="utf-8",
        )
        era_script_tags.append(f'  <script src="{doc_rel}"></script>')
        era_script_tags.append(f'  <script src="{ft_rel}"></script>')

    # Render site/index.html from prototype/template.html
    template_path = PROTOTYPE_DIR / "template.html"
    template_html = template_path.read_text(encoding="utf-8")
    marker = "<!-- PHYHIST_ERA_SCRIPTS -->"
    if marker not in template_html:
        raise RuntimeError(f"template.html 缺少脚本注入占位符: {marker}")

    rendered_html = template_html.replace(marker, "\n".join(era_script_tags))
    (SITE_DIR / "index.html").write_text(rendered_html, encoding="utf-8")

    # Sync PWA assets with auto-generated SW cache name and asset list
    pwa_dir = PROTOTYPE_DIR / "pwa"
    for fname in ("manifest.webmanifest", "icon.svg"):
        shutil.copy2(pwa_dir / fname, SITE_DIR / fname)

    core_assets = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./data/index.js"] + [
        f"./{rel}" for rel in shard_rel_paths
    ]
    digest = hashlib.sha256((rendered_html + index_text + ",".join(core_assets)).encode("utf-8")).hexdigest()[:8]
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
        shutil.copytree(assets_src, SITE_DIR / "assets", dirs_exist_ok=True)
    (SITE_DIR / ".nojekyll").write_text("", encoding="utf-8")

    return {
        "nodes": len(all_nodes_meta),
        "edges": len(all_edges),
        "active_disciplines": active_disciplines,
        "active_eras": active_eras,
    }


if __name__ == "__main__":
    summary = build()
    print(
        f"构建完成: {summary['nodes']} 节点, {summary['edges']} 关联边, "
        f"激活学科 {', '.join(summary['active_disciplines'])}, "
        f"激活时代 {', '.join(summary['active_eras'])}"
    )
